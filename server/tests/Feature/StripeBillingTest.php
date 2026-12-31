<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\User;
use App\Services\StripeGateway;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Mockery;
use Tests\TestCase;

class StripeBillingTest extends TestCase
{
    use RefreshDatabase;
    private function plan(): Plan { return Plan::create(['name' => 'Test paid plan', 'price' => 5, 'currency' => 'USD', 'billing_interval' => 'month', 'is_active' => true, 'stripe_price_id' => 'price_test']); }
    public function test_checkout_uses_server_price_is_idempotent_and_never_grants_access_from_redirect(): void
    {
        $this->freezeTime();
        $plan = $this->plan(); $user = User::factory()->create(['role' => 'user']);
        $gateway = Mockery::mock(StripeGateway::class); $this->app->instance(StripeGateway::class, $gateway);
        $gateway->shouldReceive('ready')->andReturn(true);
        $gateway->shouldReceive('price')->once()->with('price_test')->andReturn(['active' => true, 'currency' => 'usd', 'unit_amount' => 500, 'recurring' => ['interval' => 'month']]);
        $gateway->shouldReceive('checkout')->once()->withArgs(fn ($body, $key) => $body['line_items'][0]['price'] === 'price_test' && $body['subscription_data']['metadata']['user_id'] === (string) $user->id && !isset($body['amount']))->andReturn(['id' => 'cs_test', 'url' => 'https://checkout.stripe.com/c/pay/test', 'expires_at' => now()->addHour()->timestamp]);
        $input = ['plan_id' => $plan->id, 'request_key' => (string) Str::uuid(), 'amount' => 1, 'success_url' => 'https://untrusted.invalid'];
        $this->actingAs($user)->postJson('/api/billing/checkout', $input)->assertOk();
        $this->postJson('/api/billing/checkout', $input)->assertOk();
        $this->assertFalse($user->fresh()->hasPremiumSubscription()); $this->assertDatabaseCount('billing_checkouts', 1);
    }
    public function test_jod_checkout_accepts_stripe_two_decimal_amount(): void
    {
        $plan = Plan::create(['name' => 'Focus Plus Monthly', 'price' => 3.49, 'currency' => 'JOD', 'billing_interval' => 'month', 'is_active' => true, 'stripe_price_id' => 'price_jod']);
        $user = User::factory()->create(['role' => 'user']);
        $gateway = Mockery::mock(StripeGateway::class); $this->app->instance(StripeGateway::class, $gateway);
        $gateway->shouldReceive('ready')->andReturn(true);
        $gateway->shouldReceive('price')->once()->with('price_jod')->andReturn(['active' => true, 'currency' => 'jod', 'unit_amount' => 349, 'recurring' => ['interval' => 'month']]);
        $gateway->shouldReceive('checkout')->once()->andReturn(['id' => 'cs_jod', 'url' => 'https://checkout.stripe.com/c/pay/test', 'expires_at' => now()->addHour()->timestamp]);
        $this->actingAs($user)->postJson('/api/billing/checkout', ['plan_id' => $plan->id, 'request_key' => (string) Str::uuid()])
            ->assertOk()->assertJsonPath('url', 'https://checkout.stripe.com/c/pay/test');
    }
    public function test_verified_events_sync_canonical_status_and_duplicate_events_do_not_grant_twice(): void
    {
        $this->freezeTime(); $plan = $this->plan(); $user = User::factory()->create(['role' => 'user']);
        $gateway = Mockery::mock(StripeGateway::class); $this->app->instance(StripeGateway::class, $gateway);
        $event = ['id' => 'evt_one', 'type' => 'customer.subscription.updated', 'data' => ['object' => ['id' => 'sub_test']]];
        $remote = ['id' => 'sub_test', 'customer' => 'cus_test', 'status' => 'active', 'metadata' => ['user_id' => $user->id, 'plan_id' => $plan->id], 'items' => ['data' => [['price' => ['id' => 'price_test'], 'current_period_end' => now()->addMonth()->timestamp]]], 'latest_invoice' => ['status' => 'paid']];
        $gateway->shouldReceive('event')->with('verified', 'test-signature')->twice()->andReturn($event);
        $gateway->shouldReceive('subscription')->with('sub_test')->once()->andReturn($remote);
        $this->call('POST', '/api/billing/stripe/webhook', [], [], [], ['HTTP_STRIPE_SIGNATURE' => 'test-signature'], 'verified')->assertNoContent();
        $this->assertTrue($user->fresh()->hasPremiumSubscription());
        $this->call('POST', '/api/billing/stripe/webhook', [], [], [], ['HTTP_STRIPE_SIGNATURE' => 'test-signature'], 'verified')->assertNoContent();
        $this->assertDatabaseCount('subscriptions', 1);
        $gateway->shouldReceive('event')->with('bad', 'invalid')->once()->andThrow(new \UnexpectedValueException());
        $this->call('POST', '/api/billing/stripe/webhook', [], [], [], ['HTTP_STRIPE_SIGNATURE' => 'invalid'], 'bad')->assertStatus(400);
        $gateway->shouldReceive('event')->with('cancel', 'test-signature')->once()->andReturn([...$event, 'id' => 'evt_two']);
        $gateway->shouldReceive('subscription')->with('sub_test')->once()->andReturn([...$remote, 'status' => 'canceled']);
        $this->call('POST', '/api/billing/stripe/webhook', [], [], [], ['HTTP_STRIPE_SIGNATURE' => 'test-signature'], 'cancel')->assertNoContent();
        $this->assertFalse($user->fresh()->hasPremiumSubscription());
    }
    public function test_unconfigured_checkout_and_other_users_portals_are_unavailable(): void
    {
        config(['services.stripe.secret' => null, 'services.stripe.webhook_secret' => null]);
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $this->postJson('/api/billing/checkout', ['plan_id' => $this->plan()->id, 'request_key' => (string) Str::uuid()])->assertStatus(503);
        $this->postJson('/api/billing/portal')->assertUnprocessable();
    }
    public function test_checkout_requires_a_test_key_and_webhook_secret_before_it_is_offered(): void
    {
        $gateway = app(StripeGateway::class);
        config(['services.stripe.secret' => 'sk_test_example', 'services.stripe.webhook_secret' => null]);
        $this->assertFalse($gateway->ready());
        config(['services.stripe.webhook_secret' => 'whsec_example']);
        $this->assertTrue($gateway->ready());
        config(['services.stripe.secret' => 'sk_live_example', 'services.stripe.live_enabled' => false]);
        $this->assertFalse($gateway->ready());
    }
    public function test_active_provider_status_without_paid_invoice_does_not_grant_access(): void
    {
        $plan = $this->plan(); $user = User::factory()->create(['role' => 'user']);
        app(\App\Services\StripeSubscriptions::class)->sync(['id' => 'sub_waiting', 'status' => 'active', 'metadata' => ['user_id' => $user->id, 'plan_id' => $plan->id], 'items' => ['data' => [['price' => ['id' => 'price_test'], 'current_period_end' => now()->addMonth()->timestamp]]], 'latest_invoice' => ['status' => 'open']]);
        $this->assertFalse($user->fresh()->hasPremiumSubscription());
    }
}
