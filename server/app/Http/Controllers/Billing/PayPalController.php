<?php

namespace App\Http\Controllers\Billing;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Theme;
use App\Models\Decoration;
use App\Services\PayPalSandboxGateway;
use App\Services\PayPalCheckoutSync;
use App\Services\StripeGateway;
use App\Services\CosmeticPurchases;
use App\Services\StripeSubscriptions;
use App\Support\SproutStyle;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PayPalController extends Controller
{
    public function options(Request $request, PayPalSandboxGateway $paypal): array
    {
        $known=DB::table('paypal_checkouts')->where('user_id',$request->user()->id)->whereNotNull('plan_id');
        return ['paypal_ready'=>$paypal->ready(),'paypal_test'=>true,'currencies'=>['USD'],
            'subscription_plan_ids'=>$paypal->ready()?Plan::query()->whereIn('id',array_keys($paypal->planIds()))->where('currency','USD')->where('is_active',true)->where('price','>',0)->whereIn('billing_interval',['month','year'])->pluck('id')->all():[],
            'active_subscription'=>(clone $known)->whereIn('status',['active','past_due'])->exists(),
            'pending_subscription'=>(clone $known)->where('status','pending')->exists()];
    }

    public function cosmeticCheckout(Request $request, PayPalSandboxGateway $paypal, PayPalCheckoutSync $sync, StripeGateway $stripe, CosmeticPurchases $stripePurchases): array
    {
        $input=$request->validate(['item_key'=>'required|string|max:80','request_key'=>'required|uuid']);
        abort_unless($paypal->ready(),503,'PayPal sandbox checkout is not configured yet.');
        $key=$input['item_key'];$user=$request->user();
        $kind=str_starts_with($key,'decoration:')?'decoration':(str_starts_with($key,'theme:')?'theme':'sprout');
        $item=match($kind){'decoration'=>Decoration::individualItem($key,$user),'theme'=>Theme::individualItem($key,$user),default=>SproutStyle::individualItem($key)};
        abort_unless($item,422,'This accessory is not individually purchasable.');
        abort_unless(strtoupper($item['currency'])==='USD',422,'PayPal checkout only supports USD here. Choose card checkout.');
        return DB::transaction(function () use ($input,$key,$user,$kind,$item,$paypal,$sync,$stripe,$stripePurchases) {
            DB::table('users')->where('id',$user->id)->lockForUpdate()->first();
            $existing=DB::table('paypal_checkouts')->where('request_key',$input['request_key'])->first();
            if ($existing) abort_unless((int)$existing->user_id===(int)$user->id && $existing->item_key===$key,409);
            abort_if(DB::table('cosmetic_owned_items')->where('user_id',$user->id)->where('item_key',$key)->exists(),409,'You already own this accessory.');
            $card=DB::table('cosmetic_checkouts')->where('user_id',$user->id)->where('item_key',$key)->where('status','pending')->latest('id')->first();
            if ($card) {
                abort_unless($stripe->ready(),409,'Resolve your previous card checkout first.');
                $state=$stripePurchases->sync($card->stripe_session_id,$stripe);
                if ($state==='paid') return ['status'=>'paid'];
                abort_unless($state==='expired',409,'Finish or resolve your previous card checkout first.');
            }
            $prior=DB::table('paypal_checkouts')->where('user_id',$user->id)->where('item_key',$key)->where('status','pending')->latest('created_at')->first();
            if ($prior) {
                $status=$sync->cosmetic($prior->request_key,$paypal);
                if ($status==='paid') return ['status'=>'paid','session_id'=>$prior->request_key];
                if ($status==='pending') return ['status'=>'pending','url'=>$prior->url,'session_id'=>$prior->request_key];
            }
            if ($existing) abort(409,'Start a fresh checkout attempt.');
            $front=rtrim(config('app.frontend_url'),'/');
            $path=match($kind){'decoration'=>'/profile?cosmetic_checkout=','theme'=>!empty($item['special'])?'/settings/special?cosmetic_checkout=':'/settings?cosmetic_checkout=',default=>'/pet-settings?sprout_checkout='};
            $hash=$kind==='decoration'?'#decorations':'';
            $uuid=$input['request_key'];
            $amount=(int)$item['stripe_amount'];
            $remote=$paypal->createOrder(['intent'=>'CAPTURE','purchase_units'=>[['reference_id'=>$uuid,'custom_id'=>$uuid,
                'description'=>($kind==='sprout'?'Sprout: ':'Chunked: ').$item['name'],'amount'=>['currency_code'=>'USD','value'=>PayPalCheckoutSync::amount($amount)]]],
                'payment_source'=>['paypal'=>['experience_context'=>['shipping_preference'=>'NO_SHIPPING','user_action'=>'PAY_NOW',
                    'return_url'=>$front.$path.'paypal&paypal_order='.$uuid.$hash,'cancel_url'=>$front.$path.'canceled&paypal_order='.$uuid.$hash]]]],$uuid);
            abort_unless(is_string($remote['id'] ?? null) && $remote['id']!=='',502,'Could not start PayPal checkout.');
            $url=$paypal->approvalUrl($remote);
            DB::table('paypal_checkouts')->insert(['request_key'=>$uuid,'user_id'=>$user->id,'item_key'=>$key,'amount'=>$amount,'currency'=>'USD','remote_id'=>$remote['id'],
                'url'=>$url,'expires_at'=>now()->addHours(3),'status'=>'pending','created_at'=>now(),'updated_at'=>now()]);
            return ['status'=>'pending','url'=>$url,'session_id'=>$uuid];
        });
    }

    public function cosmeticStatus(Request $request, PayPalSandboxGateway $paypal, PayPalCheckoutSync $sync): array
    {
        $input=$request->validate(['session_id'=>'required|uuid']);
        $order=DB::table('paypal_checkouts')->where('request_key',$input['session_id'])->where('user_id',$request->user()->id)->whereNotNull('item_key')->first();
        abort_unless($order,404);
        return ['status'=>$sync->cosmetic($order->request_key,$paypal,true),'item_key'=>$order->item_key];
    }

    public function subscriptionCheckout(Request $request, PayPalSandboxGateway $paypal, PayPalCheckoutSync $sync, StripeGateway $stripe, StripeSubscriptions $stripeSubscriptions): array
    {
        $input=$request->validate(['plan_id'=>'required|integer','request_key'=>'required|uuid']);
        abort_unless($paypal->ready(),503,'PayPal sandbox checkout is not configured yet.');
        return DB::transaction(function () use ($input,$request,$paypal,$sync,$stripe,$stripeSubscriptions) {
            $user=$request->user();DB::table('users')->where('id',$user->id)->lockForUpdate()->first();
            $plan=Plan::query()->where('is_active',true)->where('price','>',0)->findOrFail($input['plan_id']);
            abort_unless($plan->currency==='USD',422,'PayPal checkout only supports USD here. Choose card checkout.');
            abort_unless(in_array($plan->billing_interval,['month','year'],true),422,'Unsupported billing period.');
            $remotePlan=$paypal->planIds()[$plan->id] ?? null;
            abort_unless($remotePlan,422,'This plan is not configured for PayPal sandbox.');
            abort_if($user->hasPremiumSubscription(),409,'Manage your existing subscription before starting another one.');
            foreach (DB::table('billing_checkouts')->where('user_id',$user->id)->whereNotNull('stripe_session_id')->get() as $card) {
                // A completed Stripe session may outlive its local expiry timestamp.
                abort_unless($stripe->ready(),409,'Resolve your previous card checkout first.');
                $session=$stripe->checkoutSession($card->stripe_session_id);
                if (($session['status'] ?? '')==='expired') continue;
                $subscription=$session['subscription'] ?? null;
                if (is_string($subscription) && str_starts_with($subscription,'sub_')) {
                    $remote=$stripe->subscription($subscription);
                    $stripeSubscriptions->sync($remote);
                    if (in_array($remote['status'] ?? '', ['canceled','incomplete_expired'],true)) continue;
                }
                abort(409,'Resolve your previous card checkout first.');
            }
            $existing=DB::table('paypal_checkouts')->where('request_key',$input['request_key'])->first();
            if ($existing) abort_unless((int)$existing->user_id===(int)$user->id && (int)$existing->plan_id===$plan->id,409);
            $prior=DB::table('paypal_checkouts')->where('user_id',$user->id)->whereNotNull('plan_id')->whereIn('status',['pending','active','past_due'])->latest('created_at')->first();
            if ($prior) {
                $status=$sync->subscription($prior->request_key,$paypal);
                if ($status==='active' || $status==='past_due') abort(409,'Manage your existing PayPal subscription first.');
                if ($status==='pending') {
                    abort_unless((int)$prior->plan_id===$plan->id,409,'Cancel the previous PayPal checkout before changing plans.');
                    return ['status'=>'pending','url'=>$prior->url,'session_id'=>$prior->request_key];
                }
            }
            if ($existing) abort(409,'Start a fresh checkout attempt.');
            PayPalCheckoutSync::assertPlan($paypal->plan($remotePlan),$plan,$remotePlan);
            $front=rtrim(config('app.frontend_url'),'/');$uuid=$input['request_key'];
            $remote=$paypal->createSubscription(['plan_id'=>$remotePlan,'custom_id'=>$uuid,'quantity'=>'1',
                'application_context'=>['shipping_preference'=>'NO_SHIPPING','user_action'=>'SUBSCRIBE_NOW','return_url'=>$front.'/settings?checkout=paypal&paypal_order='.$uuid,
                    'cancel_url'=>$front.'/settings?checkout=canceled&paypal_order='.$uuid]],$uuid);
            abort_unless(is_string($remote['id'] ?? null) && str_starts_with($remote['id'],'I-'),502,'Could not start PayPal subscription.');
            $url=$paypal->approvalUrl($remote);
            DB::table('paypal_checkouts')->insert(['request_key'=>$uuid,'user_id'=>$user->id,'plan_id'=>$plan->id,'remote_plan_id'=>$remotePlan,'interval'=>$plan->billing_interval,
                'amount'=>(int)round((float)$plan->price*100),'currency'=>'USD','remote_id'=>$remote['id'],'url'=>$url,'expires_at'=>now()->addHours(3),'status'=>'pending','created_at'=>now(),'updated_at'=>now()]);
            return ['status'=>'pending','url'=>$url,'session_id'=>$uuid];
        });
    }

    public function subscriptionStatus(Request $request, PayPalSandboxGateway $paypal, PayPalCheckoutSync $sync): array
    {
        $input=$request->validate(['session_id'=>'required|uuid']);
        $order=DB::table('paypal_checkouts')->where('request_key',$input['session_id'])->where('user_id',$request->user()->id)->whereNotNull('plan_id')->first();
        abort_unless($order,404);
        return ['status'=>$sync->subscription($order->request_key,$paypal),'plan_id'=>$order->plan_id];
    }

    public function cancelSubscription(Request $request, PayPalSandboxGateway $paypal, PayPalCheckoutSync $sync): array
    {
        $input=$request->validate(['session_id'=>'nullable|uuid']);
        return DB::transaction(function () use ($request,$input,$paypal,$sync) {
            $user=$request->user();DB::table('users')->where('id',$user->id)->lockForUpdate()->first();
            $order=DB::table('paypal_checkouts')->where('user_id',$user->id)->whereNotNull('plan_id')
                ->when(!empty($input['session_id']),fn($q)=>$q->where('request_key',$input['session_id']))
                ->whereIn('status',['pending','active','past_due'])->latest('created_at')->first();
            abort_unless($order,404);
            $paypal->cancelSubscription($order->remote_id);
            return ['status'=>$sync->subscription($order->request_key,$paypal),'plan_id'=>$order->plan_id];
        });
    }

    public function webhook(Request $request, PayPalSandboxGateway $paypal, PayPalCheckoutSync $sync)
    {
        abort_unless($paypal->ready() && $paypal->verify($request),400,'Invalid PayPal webhook signature.');
        $event=json_decode($request->getContent(),true);$eventId=$event['id'] ?? '';
        abort_unless(is_string($eventId) && $eventId!=='' && strlen($eventId)<200,400);
        DB::transaction(function () use ($event,$eventId,$paypal,$sync) {
            $key='paypal:'.$eventId;
            DB::table('billing_events')->insertOrIgnore(['id'=>$key,'created_at'=>now(),'updated_at'=>now()]);
            if (DB::table('billing_events')->where('id',$key)->lockForUpdate()->first()->processed_at) return;
            $resource=$event['resource'] ?? [];
            $type=$event['event_type'] ?? '';
            $id=null;
            if ($type==='CHECKOUT.ORDER.APPROVED' || $type==='CHECKOUT.ORDER.COMPLETED') $id=$resource['id'] ?? null;
            elseif (str_starts_with($type,'PAYMENT.CAPTURE.')) $id=$resource['supplementary_data']['related_ids']['order_id'] ?? null;
            elseif (str_starts_with($type,'BILLING.SUBSCRIPTION.')) $id=$resource['id'] ?? null;
            elseif (str_starts_with($type,'PAYMENT.SALE.')) $id=$resource['billing_agreement_id'] ?? null;
            if (is_string($id)) {
                $order=DB::table('paypal_checkouts')->where('remote_id',$id)->first();
                if ($order) {
                    if ($order->item_key) $sync->cosmetic($order->request_key,$paypal,$type==='CHECKOUT.ORDER.APPROVED');
                    else $sync->subscription($order->request_key,$paypal);
                }
            }
            DB::table('billing_events')->where('id',$key)->update(['processed_at'=>now(),'updated_at'=>now()]);
        });
        return response()->noContent();
    }
}
