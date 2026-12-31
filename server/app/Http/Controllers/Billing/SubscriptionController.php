<?php

namespace App\Http\Controllers\Billing;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Plan;
use App\Services\StripeGateway;
use Illuminate\Support\Facades\DB;

class SubscriptionController extends Controller
{
    public function plans(StripeGateway $stripe): array
    {
        return ['checkout_ready' => $stripe->ready(), 'plans' => Plan::where('is_active', true)->orderBy('price')->get()->map(fn ($plan) => [
            'id' => $plan->id, 'name' => $plan->name, 'price' => $plan->price, 'currency' => $plan->currency, 'interval' => $plan->billing_interval,
            'features' => app(\App\Services\PlanEntitlements::class)->forPlan($plan), 'checkout_available' => $stripe->ready() && $plan->stripe_price_id && $plan->price > 0 && in_array($plan->billing_interval, ['month', 'year'], true),
        ])];
    }
    public function checkout(Request $request, StripeGateway $stripe): array
    {
        $input = $request->validate(['plan_id' => 'required|integer', 'request_key' => 'required|uuid']);
        abort_unless($stripe->ready(), 503, 'Stripe checkout is not configured yet.');
        return DB::transaction(function () use ($input, $request, $stripe) {
            $user = $request->user(); DB::table('users')->where('id', $user->id)->lockForUpdate()->first();
            $plan = Plan::where('is_active', true)->where('price', '>', 0)->findOrFail($input['plan_id']);
            abort_unless($plan->stripe_price_id && in_array($plan->billing_interval, ['month', 'year'], true), 422, 'This plan is not available through checkout yet.');
            abort_if($user->hasPremiumSubscription(), 409, 'Manage your existing subscription before starting another one.');
            $paypalOrder=DB::table('paypal_checkouts')->where('user_id',$user->id)->whereNotNull('plan_id')->whereIn('status',['pending','active','past_due'])->latest('created_at')->first();
            if ($paypalOrder) {
                $paypal=app(\App\Services\PayPalSandboxGateway::class);
                abort_unless($paypal->ready(),409,'Manage your previous PayPal subscription first.');
                $status=app(\App\Services\PayPalCheckoutSync::class)->subscription($paypalOrder->request_key,$paypal);
                abort_unless(in_array($status,['canceled','expired'],true),409,'Manage your previous PayPal subscription first.');
            }
            $prior = DB::table('billing_checkouts')->where('request_key', $input['request_key'])->first();
            if ($prior) { abort_unless($prior->user_id === $user->id && $prior->plan_id === $plan->id, 409); if ($prior->url && $prior->expires_at > now()) return ['url' => $prior->url]; abort(409, 'Start a fresh checkout attempt.'); }
            $price = $stripe->price($plan->stripe_price_id);
            // Stripe charge amounts use two decimal places for JOD. The ISO
            // currency exponent is not the amount exponent used by its API.
            $factor = in_array($plan->currency, ['BIF','CLP','DJF','GNF','JPY','KMF','KRW','MGA','PYG','RWF','UGX','VND','VUV','XAF','XOF','XPF'], true) ? 1 : 100;
            abort_unless(($price['active'] ?? false) && ($price['currency'] ?? '') === strtolower($plan->currency) && ($price['unit_amount'] ?? null) === (int) round((float) $plan->price * $factor) && ($price['recurring']['interval'] ?? '') === $plan->billing_interval, 422, 'This plan needs its Stripe price configuration corrected.');
            $front = rtrim(config('app.frontend_url'), '/');
            $session = $stripe->checkout(['mode' => 'subscription', 'line_items' => [['price' => $plan->stripe_price_id, 'quantity' => 1]], 'customer_email' => $user->email,
                'client_reference_id' => (string) $user->id, 'subscription_data' => ['metadata' => ['user_id' => (string) $user->id, 'plan_id' => (string) $plan->id]],
                'success_url' => $front.'/settings?checkout=success', 'cancel_url' => $front.'/settings?checkout=canceled'], 'chunked:'.$user->id.':'.$input['request_key']);
            abort_unless(str_starts_with($session['url'] ?? '', 'https://checkout.stripe.com/'), 502, 'Checkout could not be opened.');
            DB::table('billing_checkouts')->insert(['request_key' => $input['request_key'], 'user_id' => $user->id, 'plan_id' => $plan->id, 'stripe_session_id' => $session['id'], 'url' => $session['url'], 'expires_at' => date('Y-m-d H:i:s', $session['expires_at']), 'created_at' => now(), 'updated_at' => now()]);
            return ['url' => $session['url']];
        });
    }
    public function portal(Request $request, StripeGateway $stripe): array
    {
        $customer = DB::table('subscriptions')->where('user_id', $request->user()->id)->where('provider', 'stripe')->whereNotNull('stripe_customer_id')->latest('id')->value('stripe_customer_id');
        abort_unless($customer, 422, 'There is no Stripe subscription to manage.');
        return ['url' => $stripe->portal($customer, rtrim(config('app.frontend_url'), '/').'/settings')];
    }
    public function webhook(Request $request, StripeGateway $stripe)
    {
        try { $event = $stripe->event($request->getContent(), $request->header('Stripe-Signature', '')); }
        catch (\UnexpectedValueException|\Stripe\Exception\SignatureVerificationException) { abort(400, 'Invalid webhook signature.'); }
        DB::transaction(function () use ($event, $stripe) {
            DB::table('billing_events')->insertOrIgnore(['id' => $event['id'], 'created_at' => now(), 'updated_at' => now()]);
            $row = DB::table('billing_events')->where('id', $event['id'])->lockForUpdate()->first();
            if ($row->processed_at) return;
            $object = $event['data']['object'] ?? [];
            if (in_array($event['type'], ['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.expired','checkout.session.async_payment_failed'],true) && isset($object['id']) && DB::table('cosmetic_checkouts')->where('stripe_session_id',$object['id'])->exists()) {
                app(\App\Services\CosmeticPurchases::class)->sync($object['id'],$stripe);
            }
            $id = str_starts_with($event['type'], 'customer.subscription.') ? $object['id'] ?? null : ($object['subscription'] ?? $object['parent']['subscription_details']['subscription'] ?? null);
            if (is_string($id) && str_starts_with($id, 'sub_') && (str_starts_with($event['type'], 'customer.subscription.') || in_array($event['type'], ['invoice.paid', 'invoice.payment_failed', 'checkout.session.completed', 'checkout.session.async_payment_succeeded'], true))) {
                DB::table('billing_subscription_guards')->insertOrIgnore(['provider_id' => $id, 'created_at' => now(), 'updated_at' => now()]);
                DB::table('billing_subscription_guards')->where('provider_id', $id)->lockForUpdate()->first();
                app(\App\Services\StripeSubscriptions::class)->sync($stripe->subscription($id));
            }
            DB::table('billing_events')->where('id', $event['id'])->update(['processed_at' => now(), 'updated_at' => now()]);
        });
        return response()->noContent();
    }
}
