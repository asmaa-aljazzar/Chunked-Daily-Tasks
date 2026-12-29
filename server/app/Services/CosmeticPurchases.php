<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

final class CosmeticPurchases
{
    // A redirect is not proof of payment. Always reconcile Stripe's canonical
    // Checkout Session against the immutable server-side order before granting ownership.
    public function sync(string $id, StripeGateway $stripe): ?string
    {
        $session = $stripe->checkoutSession($id);
        return DB::transaction(function () use ($id,$session) {
            $saved = DB::table('cosmetic_checkouts')->where('stripe_session_id',$id)->first();
            if (!$saved) return null;
            DB::table('users')->where('id',$saved->user_id)->lockForUpdate()->first();
            $order = DB::table('cosmetic_checkouts')->where('stripe_session_id',$id)->lockForUpdate()->first();
            if (!$order) return null;
            if ($order->status === 'paid') return 'paid';
            $matches = ($session['id'] ?? null) === $id
                && ($session['mode'] ?? null) === 'payment'
                && ($session['metadata']['chunked_purchase'] ?? null) === (str_starts_with($order->item_key,'decoration:')?'decoration':(str_starts_with($order->item_key,'theme:')?'theme':'sprout'))
                && ($session['metadata']['item_key'] ?? null) === $order->item_key
                && (string)($session['client_reference_id'] ?? '') === (string)$order->user_id
                && (string)($session['metadata']['user_id'] ?? '') === (string)$order->user_id
                && ($session['currency'] ?? null) === $order->currency
                && (int)($session['amount_total'] ?? -1) === (int)$order->amount;
            abort_unless($matches,422,'Checkout details do not match the saved order.');
            if (($session['payment_status'] ?? null) === 'paid' && ($session['status'] ?? null) === 'complete') {
                $intent = $session['payment_intent'] ?? null;
                abort_unless(is_string($intent) && str_starts_with($intent,'pi_'),422,'Payment confirmation is incomplete.');
                DB::table('cosmetic_owned_items')->insertOrIgnore(['user_id'=>$order->user_id,'item_key'=>$order->item_key,'created_at'=>now(),'updated_at'=>now()]);
                DB::table('cosmetic_checkouts')->where('id',$order->id)->update(['status'=>'paid','stripe_payment_intent'=>$intent,'paid_at'=>now(),'updated_at'=>now()]);
                return 'paid';
            }
            if (($session['status'] ?? null) === 'expired') {
                DB::table('cosmetic_checkouts')->where('id',$order->id)->update(['status'=>'expired','updated_at'=>now()]);
                return 'expired';
            }
            return 'pending';
        });
    }
}
