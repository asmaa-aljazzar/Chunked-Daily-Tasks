<?php

namespace Tests\Feature;

use App\Models\FocusRoom;
use App\Models\Plan;
use App\Models\User;
use App\Services\AiUsageService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminOperationsTest extends TestCase
{
    use RefreshDatabase;

    private function room(array $overrides = []): FocusRoom
    {
        return FocusRoom::create(['invite' => Str::random(40), 'name' => 'Study', 'members' => [], 'settings' => [], 'member_limit' => 6, 'visibility' => 'private', 'camera_policy' => 'disabled', 'phase' => 'focus', 'remaining' => 1500, ...$overrides]);
    }

    public function test_operational_endpoints_require_admin_and_exclude_private_content(): void
    {
        $user = User::factory()->create();
        $room = $this->room();
        $this->getJson('/api/admin/system')->assertUnauthorized();
        $this->actingAs($user)->getJson('/api/admin/rooms')->assertForbidden();
        $this->getJson('/api/admin/users/'.$user->id)->assertForbidden();
        $this->deleteJson('/api/admin/rooms/'.$room->id, ['confirm' => true])->assertForbidden();
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->getJson('/api/admin/rooms')->assertOk()->assertJsonMissingPath('data.0.invite')->assertJsonMissingPath('data.0.messages');
        $this->getJson('/api/admin/users/'.$user->id)->assertOk()->assertJsonMissingPath('password')->assertJsonMissingPath('reflections');
        config(['services.stripe.secret' => 'secret-never-returned', 'services.gemini.key' => 'another-secret']);
        $response = $this->getJson('/api/admin/system')->assertOk();
        $this->assertStringNotContainsString('secret-never-returned', $response->getContent());
        $this->assertStringNotContainsString('another-secret', $response->getContent());
    }

    public function test_admin_search_and_verification_filters_and_room_closure(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $user = User::factory()->unverified()->create(['name' => 'Unique account']);
        $this->actingAs($admin)->getJson('/api/admin/users?search=Unique&verified=no&role=user')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $user->id);
        $private = $this->room(['name' => 'Private room']);
        $fixed = $this->room(['name' => 'Permanent', 'is_fixed' => true, 'fixed_key' => 'test-fixed', 'visibility' => 'public']);
        $this->getJson('/api/admin/rooms?visibility=private')->assertOk()->assertJsonCount(1, 'data');
        $this->deleteJson('/api/admin/rooms/'.$private->id)->assertUnprocessable();
        $this->deleteJson('/api/admin/rooms/'.$fixed->id, ['confirm' => true])->assertUnprocessable();
        $this->deleteJson('/api/admin/rooms/'.$private->id, ['confirm' => true])->assertNoContent();
        $this->assertDatabaseMissing('focus_rooms', ['id' => $private->id]);
        $this->assertDatabaseHas('focus_rooms', ['id' => $fixed->id]);
    }

    public function test_plan_ai_allowances_are_enforced_for_free_paid_and_expired_subscriptions(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $user = User::factory()->create();
        $input = ['name' => 'Basic', 'price' => 0, 'currency' => 'JOD', 'billing_interval' => 'none', 'is_active' => true, 'features' => ['ai' => ['daily_requests' => 1]]];
        $freeId = $this->actingAs($admin)->postJson('/api/admin/plans', $input)->assertCreated()->json('id');
        $usage = app(AiUsageService::class);
        $this->assertSame(1, $usage->status($user)['limit']);
        $usage->consume($user);
        $this->assertSame(0, $usage->status($user)['remaining']);
        $paid = Plan::create([...$input, 'name' => 'Plus', 'price' => 5, 'features' => ['ai' => ['daily_requests' => 12]]]);
        $sub = $user->subscriptions()->make();
        $sub->forceFill(['plan_id' => $paid->id, 'status' => 'active', 'starts_at' => now()->subDay(), 'ends_at' => now()->addMonth()])->save();
        $this->assertSame(12, $usage->status($user)['limit']);
        $sub->forceFill(['ends_at' => now()->subMinute()])->save();
        $this->assertSame(1, $usage->status($user)['limit']);
        $this->patchJson('/api/admin/plans/'.$freeId, ['features' => ['ai' => ['daily_requests' => 0]]])->assertOk();
        $this->assertSame(0, $usage->status($user)['limit']);
        $this->patchJson('/api/admin/plans/'.$freeId, ['features' => ['ai' => ['daily_requests' => 1001]]])->assertUnprocessable();
        $this->actingAs($user)->patchJson('/api/admin/plans/'.$freeId, ['features' => ['ai' => ['daily_requests' => 100]]])->assertForbidden();
    }
}
