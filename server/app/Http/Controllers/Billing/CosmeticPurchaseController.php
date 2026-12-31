<?php

namespace App\Http\Controllers\Billing;

use App\Http\Controllers\Controller;
use App\Services\StripeGateway;
use App\Services\CosmeticPurchases;
use App\Support\SproutStyle;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class CosmeticPurchaseController extends Controller
{
    public function checkout(Request $request, StripeGateway $stripe, CosmeticPurchases $purchases): array
    {
        $input=$request->validate(['item_key'=>'required|string|max:80','request_key'=>'required|uuid']);
        $key=$input['item_key'];$user=$request->user();
        $kind=str_starts_with($key,'decoration:')?'decoration':(str_starts_with($key,'theme:')?'theme':'sprout');
        $item=match($kind){'decoration'=>\App\Models\Decoration::individualItem($key,$user),'theme'=>\App\Models\Theme::individualItem($key,$user),default=>SproutStyle::individualItem($key)};
        abort_unless($item,422,'This accessory is not individually purchasable.');
        abort_unless($stripe->ready(),503,'Card checkout is not configured yet.');
        $user=$request->user();
        return DB::transaction(function () use ($input,$item,$stripe,$purchases,$user,$kind) {
            DB::table('users')->where('id',$user->id)->lockForUpdate()->first();
            $paypalOrder=DB::table('paypal_checkouts')->where('user_id',$user->id)->where('item_key',$input['item_key'])->where('status','pending')->latest('created_at')->first();
            if ($paypalOrder) {
                $paypal=app(\App\Services\PayPalSandboxGateway::class);
                abort_unless($paypal->ready(),409,'Resolve your previous PayPal checkout first.');
                $status=app(\App\Services\PayPalCheckoutSync::class)->cosmetic($paypalOrder->request_key,$paypal);
                if ($status==='paid') return ['status'=>'paid'];
                abort_unless($status==='expired',409,'Resolve your previous PayPal checkout first.');
            }
            $existing=DB::table('cosmetic_checkouts')->where('request_key',$input['request_key'])->first();
            if ($existing) abort_unless((int)$existing->user_id===(int)$user->id && $existing->item_key===$input['item_key'],409);
            abort_if(DB::table('cosmetic_owned_items')->where('user_id',$user->id)->where('item_key',$input['item_key'])->exists(),409,'You already own this accessory.');
            // Reconcile prior attempts first so a delayed webhook never results in a second charge.
            $pending=DB::table('cosmetic_checkouts')->where('user_id',$user->id)->where('item_key',$input['item_key'])->where('status','pending')->latest('id')->first();
            if ($pending) {
                $status=$purchases->sync($pending->stripe_session_id,$stripe);
                if ($status==='paid') return ['status'=>'paid'];
                if ($status==='pending') {
                    if (now()->lt(\Carbon\Carbon::parse($pending->expires_at))) return ['status'=>'pending','url'=>$pending->url];
                    abort(409,'The previous checkout is still being confirmed. Try again shortly.');
                }
            }
            if ($existing) abort(409,'Start a fresh checkout.');
            $front=rtrim(config('app.frontend_url'),'/');
            $key=$input['item_key'];
            $returnPath=match($kind){'decoration'=>'/profile?cosmetic_checkout=','theme'=>!empty($item['special'])?'/settings/special?cosmetic_checkout=':'/settings?cosmetic_checkout=',default=>'/pet-settings?sprout_checkout='};
            $hash=$kind==='decoration'?'#decorations':'';
            try { $session=$stripe->checkout([
                'mode'=>'payment',
                'allowed_payment_method_types'=>['card'],
                'line_items'=>[['price_data'=>['currency'=>strtolower($item['currency']),'unit_amount'=>$item['stripe_amount'],'product_data'=>['name'=>($kind==='sprout'?'Sprout: ':'Chunked: ').$item['name']]],'quantity'=>1]],
                'customer_email'=>$user->email,
                'client_reference_id'=>(string)$user->id,
                'metadata'=>['chunked_purchase'=>$kind,'user_id'=>(string)$user->id,'item_key'=>$key],
                'success_url'=>$front.$returnPath.'{CHECKOUT_SESSION_ID}'.$hash,
                'cancel_url'=>$front.$returnPath.'canceled'.$hash,
            ],'chunked:sprout:'.$user->id.':'.$input['request_key']); }
            catch (\Stripe\Exception\ApiErrorException $failure) { abort(502,'Stripe could not open this checkout. Please try again.'); }
            abort_unless(str_starts_with($session['url']??'','https://checkout.stripe.com/') && is_string($session['id']??null) && str_starts_with($session['id'],'cs_') && isset($session['expires_at']),502,'Checkout could not be opened.');
            DB::table('cosmetic_checkouts')->insert(['user_id'=>$user->id,'item_key'=>$key,'request_key'=>$input['request_key'],'amount'=>$item['stripe_amount'],'currency'=>strtolower($item['currency']),'stripe_session_id'=>$session['id'],'url'=>$session['url'],'expires_at'=>date('Y-m-d H:i:s',$session['expires_at']),'status'=>'pending','created_at'=>now(),'updated_at'=>now()]);
            return ['status'=>'pending','url'=>$session['url']];
        });
    }

    public function status(Request $request, StripeGateway $stripe, CosmeticPurchases $purchases): array
    {
        $input=$request->validate(['session_id'=>'required|string|max:255']);
        $order=DB::table('cosmetic_checkouts')->where('stripe_session_id',$input['session_id'])->where('user_id',$request->user()->id)->first();
        abort_unless($order,404);
        $status=$order->status==='paid'?'paid':$purchases->sync($order->stripe_session_id,$stripe);
        return ['status'=>$status,'item_key'=>$order->item_key];
    }
}
