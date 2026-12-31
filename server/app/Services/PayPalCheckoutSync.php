<?php

namespace App\Services;

use App\Models\Plan;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class PayPalCheckoutSync
{
    public static function amount(int $minor): string { return sprintf('%d.%02d', intdiv($minor,100), $minor%100); }

    public static function matchesAmount(mixed $remote, int $minor): bool
    {
        // Decimal strings, never float comparison or conversion supplied by the browser.
        return is_array($remote) && ($remote['currency_code'] ?? null)==='USD'
            && is_string($remote['value'] ?? null)
            && preg_match('/^\d+(?:\.\d{1,2})?$/D', $remote['value'])
            && self::normalizedDecimal($remote['value'])===self::amount($minor);
    }

    private static function normalizedDecimal(string $amount): string
    {
        [$whole,$fraction]=array_pad(explode('.',$amount,2),2,'');
        return (ltrim($whole,'0')?:'0').'.'.str_pad($fraction,2,'0');
    }

    public static function assertPlan(array $remote, Plan $plan, string $remoteId): void
    {
        $cycle = $remote['billing_cycles'][0] ?? [];
        abort_unless(($remote['id'] ?? '')===$remoteId && ($remote['status'] ?? '')==='ACTIVE'
            && count($remote['billing_cycles'] ?? [])===1
            && ($cycle['tenure_type'] ?? '')==='REGULAR'
            && (int)($cycle['total_cycles'] ?? -1)===0
            && (int)($cycle['frequency']['interval_count'] ?? 0)===1
            && ($cycle['frequency']['interval_unit'] ?? '')===strtoupper($plan->billing_interval)
            && self::matchesAmount($cycle['pricing_scheme']['fixed_price'] ?? null,(int)round((float)$plan->price*100))
            && (float)($remote['payment_preferences']['setup_fee']['value'] ?? 0)===0.0
            && (float)($remote['taxes']['percentage'] ?? 0)===0.0
            && empty($remote['quantity_supported']),422,'PayPal plan configuration does not match the Chunked plan.');
    }

    public function cosmetic(string $key, PayPalSandboxGateway $paypal, bool $capture=false): ?string
    {
        return DB::transaction(function () use ($key,$paypal,$capture) {
            $saved=DB::table('paypal_checkouts')->where('request_key',$key)->whereNotNull('item_key')->first();
            if (!$saved) return null;
            DB::table('users')->where('id',$saved->user_id)->lockForUpdate()->first();
            $order=DB::table('paypal_checkouts')->where('request_key',$key)->lockForUpdate()->first();
            if ($order->status==='paid') return 'paid';
            if ($order->status==='expired') return 'expired';
            $remote=$paypal->order($order->remote_id);
            $this->assertOrder($remote,$order);
            if (!empty($remote['purchase_units'][0]['payments']['captures']) && ($remote['status'] ?? '')!=='COMPLETED') return 'pending';
            if (($remote['status'] ?? '')==='APPROVED' && $capture && now()->lt(Carbon::parse($order->expires_at))) {
                // A stable idempotency key prevents repeated authorization from creating a second capture.
                $paypal->capture($order->remote_id, substr(hash('sha256','chunked-paypal-capture:'.$key),0,32));
                $remote=$paypal->order($order->remote_id);
                $this->assertOrder($remote,$order);
            }
            if (($remote['status'] ?? '')==='COMPLETED') {
                $captures=$remote['purchase_units'][0]['payments']['captures'] ?? [];
                if (count($captures)===1 && ($captures[0]['status'] ?? '')==='COMPLETED') {
                    $payment=$captures[0];
                    abort_unless(self::matchesAmount($payment['amount'] ?? null,(int)$order->amount)
                        && is_string($payment['id'] ?? null) && $payment['id']!=='',422,'PayPal payment does not match the saved order.');
                    DB::table('cosmetic_owned_items')->insertOrIgnore(['user_id'=>$order->user_id,'item_key'=>$order->item_key,'created_at'=>now(),'updated_at'=>now()]);
                    DB::table('paypal_checkouts')->where('request_key',$key)->update(['status'=>'paid','capture_id'=>$payment['id'],'paid_at'=>now(),'updated_at'=>now()]);
                    return 'paid';
                }
                // An already initiated capture can still settle. Never start another charge.
                return 'pending';
            }
            if (($remote['status'] ?? '')==='VOIDED' || now()->gte(Carbon::parse($order->expires_at))) {
                DB::table('paypal_checkouts')->where('request_key',$key)->update(['status'=>'expired','updated_at'=>now()]);
                return 'expired';
            }
            return 'pending';
        });
    }

    private function assertOrder(array $remote, object $order): void
    {
        $unit=$remote['purchase_units'][0] ?? [];
        abort_unless(($remote['id'] ?? '')===$order->remote_id && ($remote['intent'] ?? '')==='CAPTURE'
            && count($remote['purchase_units'] ?? [])===1
            && ($unit['custom_id'] ?? '')===$order->request_key
            && ($unit['reference_id'] ?? '')===$order->request_key
            && self::matchesAmount($unit['amount'] ?? null,(int)$order->amount),422,'PayPal order does not match the saved checkout.');
    }

    public function subscription(string $key, PayPalSandboxGateway $paypal): ?string
    {
        return DB::transaction(function () use ($key,$paypal) {
            $saved=DB::table('paypal_checkouts')->where('request_key',$key)->whereNotNull('plan_id')->first();
            if (!$saved) return null;
            DB::table('users')->where('id',$saved->user_id)->lockForUpdate()->first();
            $order=DB::table('paypal_checkouts')->where('request_key',$key)->lockForUpdate()->first();
            $remote=$paypal->subscription($order->remote_id);
            abort_unless(($remote['id'] ?? '')===$order->remote_id && ($remote['custom_id'] ?? '')===$order->request_key
                && ($remote['plan_id'] ?? '')===$order->remote_plan_id && (string)($remote['quantity'] ?? '1')==='1',422,'PayPal subscription does not match the saved checkout.');
            $plan=Plan::find($order->plan_id);
            $state=$remote['status'] ?? '';
            $status=match($state){'CANCELLED'=>'canceled','EXPIRED'=>'expired','SUSPENDED'=>'past_due',default=>'pending'};
            $end=now();
            // Verified remote status alone is not evidence of payment. Require the latest completed
            // subscription transaction at the exact saved currency/price and a valid future billing date.
            $payment=$remote['billing_info']['last_payment'] ?? [];
            $paymentTime=isset($payment['time']) ? Carbon::parse($payment['time']) : null;
            $next=isset($remote['billing_info']['next_billing_time']) ? Carbon::parse($remote['billing_info']['next_billing_time']) : null;
            if ($state==='ACTIVE' && $plan?->is_active && $plan->currency==='USD'
                && $plan->billing_interval===$order->interval && (int)round((float)$plan->price*100)===(int)$order->amount
                && $paymentTime && $paymentTime->lte(now()->addMinutes(5)) && $next && $next->gt(now())
                && self::matchesAmount($payment['amount'] ?? null,(int)$order->amount)) {
                $maxEnd=$order->interval==='year' ? $paymentTime->copy()->addYearNoOverflow()->addDays(2) : $paymentTime->copy()->addMonthNoOverflow()->addDays(2);
                if ($next->lte($maxEnd)) {
                    $transactions=$paypal->transactions($order->remote_id,$paymentTime->copy()->subHours(24)->utc()->toIso8601String(),now()->addMinutes(5)->utc()->toIso8601String())['transactions'] ?? [];
                    foreach ($transactions as $transaction) {
                        if (($transaction['status'] ?? '')==='COMPLETED' && is_string($transaction['id'] ?? null)
                            && isset($transaction['time']) && abs(Carbon::parse($transaction['time'])->diffInSeconds($paymentTime,true))<300
                            && self::matchesAmount($transaction['amount_with_breakdown']['gross_amount'] ?? null,(int)$order->amount)) {
                            $status='active';$end=$next;break;
                        }
                    }
                }
            }
            // Use the provider subscription ID with an explicit namespace (never collide with Stripe).
            $id='paypal:'.$order->remote_id;
            $existing=DB::table('subscriptions')->where('provider_subscription_id',$id)->first();
            abort_if($existing && (int)$existing->user_id!==(int)$order->user_id,409);
            DB::table('subscriptions')->updateOrInsert(['provider_subscription_id'=>$id],[
                'user_id'=>$order->user_id,'plan_id'=>$order->plan_id,'provider'=>'paypal','status'=>$status,
                'starts_at'=>$existing?->starts_at ?? (isset($remote['start_time'])?Carbon::parse($remote['start_time']):now()),
                'ends_at'=>$end,'canceled_at'=>$status==='canceled'?now():null,'created_at'=>$existing?->created_at ?? now(),'updated_at'=>now()
            ]);
            DB::table('paypal_checkouts')->where('request_key',$key)->update(['status'=>$status,'paid_at'=>$status==='active'?($order->paid_at ?? now()):$order->paid_at,'updated_at'=>now()]);
            return $status;
        });
    }
}
