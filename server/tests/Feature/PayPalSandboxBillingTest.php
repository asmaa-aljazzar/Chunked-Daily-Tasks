<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\User;
use App\Services\PayPalSandboxGateway;
use App\Services\StripeGateway;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class PayPalSandboxBillingTest extends TestCase
{
    use RefreshDatabase;

    private function configure(): User
    {
        config(['services.paypal_sandbox.enabled'=>true,'services.paypal_sandbox.client_id'=>'sandbox-example',
            'services.paypal_sandbox.secret'=>'sandbox-secret','services.paypal_sandbox.webhook_id'=>'WH-test','services.stripe.sprout_currency'=>'USD']);
        Http::preventStrayRequests();
        return User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
    }

    private function url(string $path): string { return 'https://api-m.sandbox.paypal.com'.$path; }

    public function test_server_priced_capture_is_owned_only_after_verified_matching_payment(): void
    {
        $user=$this->configure();$uuid=(string)Str::uuid();$remote='ORDER-ONE';
        $unit=['custom_id'=>$uuid,'reference_id'=>$uuid,'amount'=>['currency_code'=>'USD','value'=>'1.75']];
        $order=['id'=>$remote,'intent'=>'CAPTURE','status'=>'APPROVED','purchase_units'=>[$unit]];
        $paid=[...$order,'status'=>'COMPLETED','purchase_units'=>[[...$unit,'payments'=>['captures'=>[['id'=>'CAPTURE-ONE','status'=>'COMPLETED','amount'=>$unit['amount']]]]]]];
        Http::fake([
            $this->url('/v1/oauth2/token')=>Http::response(['access_token'=>'sandbox-token']),
            $this->url('/v2/checkout/orders')=>Http::response(['id'=>$remote,'links'=>[['rel'=>'approve','href'=>'https://www.sandbox.paypal.com/checkoutnow?token=ORDER-ONE']]],201),
            $this->url('/v2/checkout/orders/'.$remote.'/capture')=>Http::response($paid,201),
            $this->url('/v2/checkout/orders/'.$remote)=>Http::sequence()->push($order)->push($paid)
        ]);
        $this->actingAs($user)->postJson('/api/billing/paypal/cosmetics/checkout',['item_key'=>'hat:explorer','request_key'=>$uuid,'amount'=>1,'currency'=>'JOD'])
            ->assertOk()->assertJsonPath('session_id',$uuid);
        Http::assertSent(fn($request)=>$request->url()===$this->url('/v2/checkout/orders')
            && $request['purchase_units'][0]['amount']===['currency_code'=>'USD','value'=>'1.75']);
        $this->assertDatabaseCount('cosmetic_owned_items',0);
        $other=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $this->actingAs($other)->postJson('/api/billing/paypal/cosmetics/status',['session_id'=>$uuid])->assertNotFound();
        $this->actingAs($user)->postJson('/api/billing/paypal/cosmetics/status',['session_id'=>$uuid])->assertOk()->assertJsonPath('status','paid');
        $this->postJson('/api/billing/paypal/cosmetics/status',['session_id'=>$uuid])->assertOk()->assertJsonPath('status','paid');
        $this->assertDatabaseCount('cosmetic_owned_items',1);
        $this->assertDatabaseHas('paypal_checkouts',['request_key'=>$uuid,'capture_id'=>'CAPTURE-ONE','status'=>'paid']);
    }

    public function test_unconfigured_and_non_usd_orders_are_rejected_without_network(): void
    {
        $user=$this->configure();Http::fake();
        config(['services.stripe.sprout_currency'=>'JOD']);
        $this->actingAs($user)->postJson('/api/billing/paypal/cosmetics/checkout',['item_key'=>'hat:explorer','request_key'=>(string)Str::uuid()])->assertUnprocessable();
        config(['services.paypal_sandbox.enabled'=>false]);
        $this->getJson('/api/billing/paypal/options')->assertOk()->assertJsonPath('paypal_ready',false);
        $this->postJson('/api/billing/paypal/cosmetics/checkout',['item_key'=>'hat:explorer','request_key'=>(string)Str::uuid()])->assertStatus(503);
        Http::assertNothingSent();
    }

    public function test_subscription_needs_matching_completed_transaction_and_cancellation_revokes_access(): void
    {
        $this->freezeTime();
        $user=$this->configure();
        $plan=Plan::create(['name'=>'PayPal fixture','price'=>5.00,'currency'=>'USD','billing_interval'=>'month','is_active'=>true]);
        config(['services.paypal_sandbox.plan_ids'=>json_encode([$plan->id=>'P-PLAN'])]);
        $uuid=(string)Str::uuid();$remote='I-SUB';
        $price=['currency_code'=>'USD','value'=>'5.00'];
        $remotePlan=['id'=>'P-PLAN','status'=>'ACTIVE','billing_cycles'=>[['tenure_type'=>'REGULAR','total_cycles'=>0,'frequency'=>['interval_unit'=>'MONTH','interval_count'=>1],'pricing_scheme'=>['fixed_price'=>$price]]]];
        $sub=['id'=>$remote,'custom_id'=>$uuid,'plan_id'=>'P-PLAN','quantity'=>'1','status'=>'ACTIVE','start_time'=>now()->utc()->toIso8601String(),'billing_info'=>['last_payment'=>['amount'=>$price,'time'=>now()->utc()->toIso8601String()],'next_billing_time'=>now()->addMonthNoOverflow()->utc()->toIso8601String()]];
        $paid=['transactions'=>[['status'=>'COMPLETED','id'=>'PAYMENT-ONE','time'=>now()->utc()->toIso8601String(),'amount_with_breakdown'=>['gross_amount'=>$price]]]];
        Http::fake([
            $this->url('/v1/oauth2/token')=>Http::response(['access_token'=>'sandbox-token']),
            $this->url('/v1/billing/plans/P-PLAN')=>Http::response($remotePlan),
            $this->url('/v1/billing/subscriptions')=>Http::response(['id'=>$remote,'links'=>[['rel'=>'approve','href'=>'https://www.sandbox.paypal.com/webapps/billing/subscriptions?ba_token=test']]],201),
            $this->url('/v1/billing/subscriptions/'.$remote.'/transactions*')=>Http::sequence()->push(['transactions'=>[]])->push($paid),
            $this->url('/v1/billing/subscriptions/'.$remote.'/cancel')=>Http::response([],204),
            $this->url('/v1/billing/subscriptions/'.$remote)=>Http::sequence()->push($sub)->push($sub)->push([...$sub,'status'=>'CANCELLED'])
        ]);
        $this->actingAs($user)->getJson('/api/billing/paypal/options')->assertOk()->assertJsonFragment(['subscription_plan_ids'=>[$plan->id]]);
        $this->postJson('/api/billing/paypal/subscription/checkout',['plan_id'=>$plan->id,'request_key'=>$uuid])->assertOk()->assertJsonPath('session_id',$uuid);
        $this->assertFalse($user->fresh()->hasPremiumSubscription());
        $this->getJson('/api/billing/paypal/subscription/status?session_id='.$uuid)->assertOk()->assertJsonPath('status','pending');
        $this->assertFalse($user->fresh()->hasPremiumSubscription());
        $this->getJson('/api/billing/paypal/subscription/status?session_id='.$uuid)->assertOk()->assertJsonPath('status','active');
        $this->assertTrue($user->fresh()->hasPremiumSubscription());
        $this->postJson('/api/billing/paypal/subscription/cancel')->assertOk()->assertJsonPath('status','canceled');
        $this->assertFalse($user->fresh()->hasPremiumSubscription());
    }

    public function test_webhook_rejects_invalid_signature_and_deduplicates_verified_events(): void
    {
        $this->configure();
        $headers=['PayPal-Auth-Algo'=>'SHA256withRSA','PayPal-Cert-Url'=>'https://api.sandbox.paypal.com/cert','PayPal-Transmission-Id'=>'x','PayPal-Transmission-Sig'=>'s','PayPal-Transmission-Time'=>'2026-12-31T00:00:00Z'];
        Http::fake([$this->url('/v1/oauth2/token')=>Http::response(['access_token'=>'sandbox-token']),
            $this->url('/v1/notifications/verify-webhook-signature')=>Http::sequence()->push(['verification_status'=>'FAILURE'])->push(['verification_status'=>'SUCCESS'])->push(['verification_status'=>'SUCCESS'])]);
        $event=['id'=>'WH-event','event_type'=>'CHECKOUT.ORDER.APPROVED','resource'=>['id'=>'unknown']];
        $this->postJson('/api/billing/paypal/webhook',$event,$headers)->assertStatus(400);
        $this->postJson('/api/billing/paypal/webhook',$event,$headers)->assertNoContent();
        $this->postJson('/api/billing/paypal/webhook',$event,$headers)->assertNoContent();
        $this->assertDatabaseHas('billing_events',['id'=>'paypal:WH-event']);
        $this->assertDatabaseCount('billing_events',1);
    }

    public function test_amount_mismatch_and_cross_provider_pending_guard_never_create_second_checkout(): void
    {
        $user=$this->configure();$uuid=(string)Str::uuid();$remote='ORDER-GUARD';
        $bad=['id'=>$remote,'intent'=>'CAPTURE','status'=>'COMPLETED','purchase_units'=>[['custom_id'=>$uuid,'reference_id'=>$uuid,'amount'=>['currency_code'=>'USD','value'=>'0.01']]]];
        Http::fake([
            $this->url('/v1/oauth2/token')=>Http::response(['access_token'=>'sandbox-token']),
            $this->url('/v2/checkout/orders')=>Http::response(['id'=>$remote,'links'=>[['rel'=>'approve','href'=>'https://www.sandbox.paypal.com/checkoutnow?token=ORDER-GUARD']]],201),
            $this->url('/v2/checkout/orders/'.$remote)=>Http::response($bad)
        ]);
        $this->actingAs($user)->postJson('/api/billing/paypal/cosmetics/checkout',['item_key'=>'hat:explorer','request_key'=>$uuid])->assertOk();
        $stripe=\Mockery::mock(StripeGateway::class);$stripe->shouldReceive('ready')->andReturn(true);$stripe->shouldNotReceive('checkout');
        $this->app->instance(StripeGateway::class,$stripe);
        $this->postJson('/api/billing/paypal/cosmetics/status',['session_id'=>$uuid])->assertUnprocessable();
        $this->postJson('/api/billing/sprout/checkout',['item_key'=>'hat:explorer','request_key'=>(string)Str::uuid()])->assertUnprocessable();
        $this->assertDatabaseCount('cosmetic_owned_items',0);
        $this->assertDatabaseCount('paypal_checkouts',1);
        $this->assertDatabaseCount('cosmetic_checkouts',0);
    }


    public function test_callback_only_mode_is_restricted_to_private_loopback_and_rejects_unsigned_webhooks(): void
    {
        $this->configure();Http::fake();
        config(['services.paypal_sandbox.webhook_id'=>null,'services.paypal_sandbox.local_callback_only'=>true,'app.url'=>'http://127.0.0.1:8000','app.frontend_url'=>'http://localhost:5173']);
        $previous=$this->app['env'];
        try {
            $this->app->instance('env','local');
            $this->assertTrue(app(PayPalSandboxGateway::class)->ready());
            $this->postJson('/api/billing/paypal/webhook',['id'=>'unsigned'])->assertStatus(400);
            config(['app.frontend_url'=>'https://chunked.example.com']);
            $this->assertFalse(app(PayPalSandboxGateway::class)->ready());
            config(['app.frontend_url'=>'http://localhost:5173']);
            $this->app->instance('env','staging');
            $this->assertFalse(app(PayPalSandboxGateway::class)->ready());
            $this->app->instance('env','local');
            config(['services.paypal_sandbox.local_callback_only'=>false]);
            $this->assertFalse(app(PayPalSandboxGateway::class)->ready());
            Http::assertNothingSent();
        } finally { $this->app->instance('env',$previous); }
    }

    public function test_sandbox_setting_never_enables_production_checkout(): void
    {
        $this->configure();
        $previous=$this->app['env'];
        try {
            $this->app->instance('env','production');
            $this->assertFalse(app(PayPalSandboxGateway::class)->ready());
            $this->app->instance('env','staging');
            $this->assertTrue(app(PayPalSandboxGateway::class)->ready());
            config(['services.paypal_sandbox.enabled'=>false]);
            $this->assertFalse(app(PayPalSandboxGateway::class)->ready());
        } finally {
            $this->app->instance('env',$previous);
        }
    }

}
