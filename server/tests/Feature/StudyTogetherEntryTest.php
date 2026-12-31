<?php

namespace Tests\Feature;

use App\Models\FocusRoom;
use App\Models\Plan;
use App\Models\User;
use App\Services\PlanEntitlements;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\Support\CreatesStudyHost;
use Tests\TestCase;

class StudyTogetherEntryTest extends TestCase
{
    use RefreshDatabase, CreatesStudyHost;

    private array $timer = ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];

    private function room(User $host, array $overrides = []): FocusRoom
    {
        return FocusRoom::create([
            'host_id' => $host->id, 'creator_id' => $host->id, 'invite' => Str::random(40), 'name' => 'Study',
            'members' => [$host->id], 'member_limit' => 5, 'settings' => $this->timer,
            'phase' => 'focus', 'remaining' => 1500, 'visibility' => 'public', 'camera_policy' => 'disabled',
            'last_activity_at' => now(), 'expires_at' => now()->addHours(12), ...$overrides,
        ]);
    }

    public function test_free_accounts_can_discover_preview_and_join_but_cannot_host(): void
    {
        $this->getJson('/api/focus-rooms/public')->assertUnauthorized();
        $free = User::factory()->create(['role' => 'user']);
        $host = $this->paidHost();
        $room = $this->room($host);
        $this->actingAs($free)->getJson('/api/focus-rooms/capabilities')->assertOk()
            ->assertJsonPath('entitlements.rooms.create', false)->assertJsonPath('max_room_members', 0)
            ->assertJsonPath('entitlements.camera.custom_backgrounds', false);
        $this->postJson('/api/focus-rooms', $this->timer)->assertForbidden();
        $this->getJson('/api/focus-rooms/public')->assertOk()->assertJsonFragment(['name' => 'Study']);
        $this->getJson("/api/focus-rooms/{$room->invite}/preview")->assertOk()->assertJsonPath('member_count', 1);
        $this->assertSame([$host->id], $room->fresh()->members);
        $this->postJson("/api/focus-rooms/{$room->invite}/join")->assertOk()->assertJsonCount(2, 'members');
        $this->getJson("/api/focus-rooms/{$room->invite}/preview")->assertOk()->assertJsonPath('already_joined', true);
    }

    public function test_public_directory_remains_user_only_and_verified_users_can_join_a_fixed_room(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->getJson('/api/focus-rooms/public')->assertForbidden();

        $unverified = User::factory()->create(['role' => 'user', 'email_verified_at' => null]);
        $this->actingAs($unverified)->getJson('/api/focus-rooms/public')->assertStatus(409);

        $user = User::factory()->create(['role' => 'user']);
        $directory = $this->actingAs($user)->getJson('/api/focus-rooms/public')
            ->assertOk()->assertJsonCount(5, 'rooms')->json('rooms');
        $room = collect($directory)->firstWhere('camera_policy', 'disabled');
        $this->getJson("/api/focus-rooms/{$room['invite']}/preview")
            ->assertOk()->assertJsonPath('is_fixed', true);
        $this->postJson("/api/focus-rooms/{$room['invite']}/join")
            ->assertOk()->assertJsonPath('is_fixed', true)->assertJsonCount(1, 'members');
    }

    public function test_room_discovery_and_link_previews_expose_device_rules(): void
    {
        $host = $this->paidHost();
        $viewer = User::factory()->create(['role' => 'user']);
        foreach (['disabled', 'optional', 'required'] as $policy) {
            foreach ([false, true] as $voice) {
                $room = $this->room($host, ['camera_policy' => $policy, 'voice_open' => $voice]);
                $this->actingAs($viewer)->getJson("/api/focus-rooms/{$room->invite}/preview")->assertOk()
                    ->assertJsonPath('camera_policy', $policy)->assertJsonPath('voice_open', $voice);
                $this->getJson('/api/focus-rooms/public')->assertOk()->assertJsonFragment([
                    'invite' => $room->invite, 'camera_policy' => $policy, 'voice_open' => $voice,
                ]);
                $room->delete();
            }
        }
    }

    public function test_local_test_hosting_requires_no_payment_and_is_unavailable_in_production(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $this->artisan('study:enable-local-host', ['email' => $user->email])->assertSuccessful();
        $this->assertTrue(app(PlanEntitlements::class)->forUser($user)['rooms']['create']);
        $this->assertDatabaseCount('transactions', 0);
        $this->app->instance('env', 'production');
        $other = User::factory()->create(['role' => 'user']);
        $this->artisan('study:enable-local-host', ['email' => $other->email])->assertFailed();
        $this->assertFalse(app(PlanEntitlements::class)->forUser($other)['rooms']['create']);
    }

    public function test_hosting_uses_entitlements_instead_of_the_plan_name(): void
    {
        $host = $this->paidHost(['rooms' => ['create' => true, 'max_participants' => 4], 'camera' => ['custom_backgrounds' => false]]);
        Plan::query()->update(['name' => 'A completely different name']);
        $this->actingAs($host)->getJson('/api/focus-rooms/capabilities')->assertOk()
            ->assertJsonPath('max_room_members', 4)->assertJsonPath('entitlements.camera.custom_backgrounds', false);
        $this->postJson('/api/focus-rooms', [...$this->timer, 'member_limit' => 5])->assertUnprocessable();
        $invite = $this->postJson('/api/focus-rooms', [...$this->timer, 'member_limit' => 4])->assertCreated()
            ->assertJsonPath('visibility', 'private')->assertJsonPath('camera_policy', 'disabled')->json('invite');
        $this->assertDatabaseHas('focus_rooms', ['invite' => $invite, 'creator_id' => $host->id]);
    }

    public function test_expired_or_disabled_hosting_does_not_grant_room_creation(): void
    {
        $host = $this->paidHost(['rooms' => ['create' => false, 'max_participants' => 200]]);
        $this->actingAs($host)->postJson('/api/focus-rooms', $this->timer)->assertForbidden();
        Plan::query()->update(['features' => null]);
        DB::table('subscriptions')->update(['ends_at' => now()->subSecond()]);
        $this->postJson('/api/focus-rooms', $this->timer)->assertForbidden();
    }

    public function test_200_is_a_configured_ceiling_and_not_the_current_rollout_limit(): void
    {
        $host = $this->paidHost(['rooms' => ['create' => true, 'max_participants' => 200]]);
        $this->assertSame(200, app(PlanEntitlements::class)->forUser($host)['rooms']['max_participants']);
        $this->actingAs($host)->getJson('/api/focus-rooms/capabilities')->assertOk()->assertJsonPath('max_room_members', 6);
        $this->postJson('/api/focus-rooms', [...$this->timer, 'member_limit' => 7])->assertUnprocessable();
        $this->postJson('/api/focus-rooms', [...$this->timer, 'member_limit' => 200])->assertUnprocessable();
    }

    public function test_discovery_excludes_private_full_expired_and_inactive_rooms(): void
    {
        $host = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $visible = $this->room($host);
        $private = $this->room($host, ['visibility' => 'private']);
        $this->room($host, ['members' => [$host->id, $guest->id], 'member_limit' => 2]);
        $expired = $this->room($host, ['expires_at' => now()->subSecond()]);
        $this->room($host, ['last_activity_at' => now()->subMinutes(6)]);
        $response = $this->actingAs($guest)->getJson('/api/focus-rooms/public')->assertOk()->assertJsonCount(6, 'rooms');
        $this->assertSame($visible->invite, collect($response->json('rooms'))->firstWhere('is_fixed', false)['invite']);
        $this->assertArrayNotHasKey('members', $response->json('rooms.0'));
        $this->getJson("/api/focus-rooms/{$private->invite}")->assertNotFound();
        $this->getJson("/api/focus-rooms/{$private->invite}/preview")->assertOk();
        $this->getJson("/api/focus-rooms/{$expired->invite}/preview")->assertNotFound();
        $this->postJson("/api/focus-rooms/{$expired->invite}/join")->assertNotFound();
    }

    public function test_discovery_returns_no_more_than_ten_unique_rooms(): void
    {
        $host = $this->paidHost();
        for ($index = 0; $index < 13; $index++) $this->room($host, ['name' => "Room $index"]);
        $rooms = $this->actingAs($host)->getJson('/api/focus-rooms/public')->assertOk()->assertJsonCount(10, 'rooms')->json('rooms');
        $this->assertCount(10, array_unique(array_column($rooms, 'invite')));
    }

    public function test_join_rechecks_capacity_after_preview_and_is_idempotent(): void
    {
        $host = $this->paidHost();
        $first = User::factory()->create(['role' => 'user']);
        $second = User::factory()->create(['role' => 'user']);
        $room = $this->room($host, ['member_limit' => 2]);
        $this->actingAs($first)->getJson("/api/focus-rooms/{$room->invite}/preview")->assertOk();
        $this->actingAs($second)->postJson("/api/focus-rooms/{$room->invite}/join")->assertOk();
        $this->postJson("/api/focus-rooms/{$room->invite}/join")->assertOk()->assertJsonCount(2, 'members');
        $this->getJson("/api/focus-rooms/{$room->invite}/preview")->assertOk()->assertJsonPath('already_joined', true);
        $this->actingAs($first)->postJson("/api/focus-rooms/{$room->invite}/join")->assertConflict();
    }

    public function test_only_the_host_can_change_visibility_and_camera_access_is_not_faked(): void
    {
        $host = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $room = $this->room($host);
        $this->actingAs($guest)->postJson("/api/focus-rooms/{$room->invite}/join")->assertOk();
        $this->patchJson("/api/focus-rooms/{$room->invite}/settings", ['visibility' => 'private'])->assertForbidden();
        $this->actingAs($host)->patchJson("/api/focus-rooms/{$room->invite}/settings", ['visibility' => 'private'])->assertOk()->assertJsonPath('visibility', 'private');
        $this->patchJson("/api/focus-rooms/{$room->invite}/settings", ['camera_policy' => 'required'])->assertUnprocessable();
        $this->postJson('/api/focus-rooms', [...$this->timer, 'camera_policy' => 'optional'])->assertUnprocessable();
    }

    public function test_admin_can_configure_typed_allowances_and_partial_updates_preserve_other_features(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $plan = Plan::create(['name' => 'Paid', 'price' => 3, 'currency' => 'JOD', 'billing_interval' => 'month', 'is_active' => true]);
        $this->actingAs($admin)->patchJson("/api/admin/plans/{$plan->id}", ['features' => [
            'rooms' => ['create' => true, 'max_participants' => 20], 'camera' => ['custom_backgrounds' => false],
        ]])->assertOk()->assertJsonPath('features.rooms.max_participants', 20);
        $this->patchJson("/api/admin/plans/{$plan->id}", ['features' => ['rooms' => ['max_participants' => 30]]])
            ->assertOk()->assertJsonPath('features.rooms.create', true)->assertJsonPath('features.camera.custom_backgrounds', false);
        $this->patchJson("/api/admin/plans/{$plan->id}", ['features' => ['rooms' => ['max_participants' => 201]]])->assertUnprocessable();
        $this->patchJson("/api/admin/plans/{$plan->id}", ['features' => ['unknown_permission' => true]])->assertUnprocessable();
    }
}
