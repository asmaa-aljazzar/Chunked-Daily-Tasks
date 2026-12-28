<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\AiUsageService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Exceptions\HttpResponseException;
use Tests\TestCase;

class AiUsageServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_ai_usage_is_unlimited_and_does_not_consume_quota(): void
    {
        config(['services.gemini.daily_limit' => 1]);
        $admin = User::factory()->create(['role' => 'admin']);
        $usage = app(AiUsageService::class);

        $this->actingAs($admin)->getJson('/api/ai/usage')
            ->assertOk()->assertJsonPath('usage.unlimited', true)->assertJsonPath('usage.remaining', null);

        $usage->consume($admin);
        $usage->consume($admin);

        $this->assertDatabaseCount('ai_daily_usages', 0);
    }

    public function test_paid_members_get_a_larger_shared_daily_allowance(): void
    {
        config(['services.gemini.daily_limit' => 5, 'services.gemini.premium_daily_limit' => 50]);
        $user = User::factory()->create(['role' => 'user']);
        $plan = \App\Models\Plan::create([
            'name' => 'Premium', 'price' => 5, 'currency' => 'USD',
            'billing_interval' => 'month', 'is_active' => true,
        ]);

        $this->actingAs($user)->getJson('/api/ai/usage')
            ->assertOk()->assertJsonPath('usage.limit', 5);
        app(AiUsageService::class)->consume($user);

        $subscription = $user->subscriptions()->forceCreate([
            'plan_id' => $plan->id, 'status' => 'active',
            'starts_at' => now()->subDay(), 'ends_at' => now()->addMonth(),
        ]);

        $this->getJson('/api/ai/usage')->assertOk()
            ->assertJsonPath('usage.limit', 50)->assertJsonPath('usage.remaining', 49);
        for ($i = 0; $i < 49; $i++) {
            app(AiUsageService::class)->consume($user);
        }

        $this->assertSame(0, app(AiUsageService::class)->status($user)['remaining']);
        try {
            app(AiUsageService::class)->consume($user);
            $this->fail('The 51st request should be rate limited.');
        } catch (HttpResponseException $exception) {
            $this->assertSame(429, $exception->getResponse()->getStatusCode());
        }

        $plan->update(['features' => ['ai' => ['daily_requests' => 80]]]);
        $this->getJson('/api/ai/usage')->assertOk()
            ->assertJsonPath('usage.limit', 80)->assertJsonPath('usage.remaining', 30);
        $subscription->forceFill(['status' => 'expired'])->save();
        $this->getJson('/api/ai/usage')->assertOk()
            ->assertJsonPath('usage.limit', 5)->assertJsonPath('usage.remaining', 0);
    }

    public function test_non_admin_daily_ai_limit_is_unchanged(): void
    {
        config(['services.gemini.daily_limit' => 1]);
        $user = User::factory()->create(['role' => 'user']);
        $usage = app(AiUsageService::class);

        $this->assertFalse($usage->consume($user)['unlimited']);
        try {
            $usage->consume($user);
            $this->fail('The second AI request should be rate limited.');
        } catch (HttpResponseException $exception) {
            $this->assertSame(429, $exception->getResponse()->getStatusCode());
        }
    }
}
