<?php

namespace Tests\Feature;

use App\Models\FocusRoom;
use App\Models\User;
use App\Services\FixedStudyRooms;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\CreatesStudyHost;
use Tests\TestCase;

class StudyRoomMembershipTest extends TestCase
{
    use RefreshDatabase, CreatesStudyHost;

    private array $timer = ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];

    public function test_fixed_public_rooms_offer_optional_cameras_and_camera_free_choices(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $rooms = collect($this->actingAs($user)->getJson('/api/focus-rooms/public')->assertOk()->json('rooms'));
        $this->assertSame(['Pomodoro Club', 'Study Lounge'], $rooms->where('camera_policy', 'optional')->pluck('name')->sort()->values()->all());
        $this->assertSame(3, $rooms->where('camera_policy', 'disabled')->count());
        $camera = $rooms->firstWhere('name', 'Study Lounge');
        $this->postJson('/api/focus-rooms/'.$camera['invite'].'/join')->assertStatus(503);
        $this->partialMock(\App\Services\LiveKitTransport::class, function ($mock) { $mock->shouldReceive('ready')->andReturn(true); });
        $this->postJson('/api/focus-rooms/'.$camera['invite'].'/join')->assertOk()
            ->assertJsonPath('camera_policy', 'optional')->assertJsonPath('is_fixed', true)->assertJsonCount(1, 'members');
        $this->assertDatabaseHas('focus_room_memberships', ['user_id' => $user->id, 'camera_deadline' => null]);
    }

    public function test_existing_fixed_room_camera_upgrade_preserves_invite_and_waits_until_empty(): void
    {
        app(FixedStudyRooms::class)->ensure();
        $room = FocusRoom::where('fixed_key', 'study-lounge')->firstOrFail();
        $room->update(['camera_policy' => 'disabled']);
        $invite = $room->invite;
        $epoch = $room->media_room;
        $revision = $room->policy_revision;
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->postJson('/api/focus-rooms/'.$invite.'/join')->assertOk();
        app(FixedStudyRooms::class)->ensure();
        $this->assertSame('disabled', $room->fresh()->camera_policy);
        $this->assertSame($epoch, $room->fresh()->media_room);
        $this->deleteJson('/api/focus-rooms/'.$invite.'/membership')->assertNoContent();
        app(FixedStudyRooms::class)->ensure();
        $room->refresh();
        $this->assertSame('optional', $room->camera_policy);
        $this->assertSame($invite, $room->invite);
        $this->assertNotSame($epoch, $room->media_room);
        $this->assertSame($revision + 1, $room->policy_revision);
        $epoch = $room->media_room;
        app(FixedStudyRooms::class)->ensure();
        $this->assertSame($epoch, $room->fresh()->media_room);
    }

    public function test_five_fixed_rooms_keep_their_links_when_empty_and_are_free_to_join(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $rooms = $this->actingAs($user)->getJson('/api/focus-rooms/public')->assertOk()->assertJsonCount(5, 'rooms')->json('rooms');
        $this->assertSame(['Deep Focus', 'Pomodoro Club', 'Quiet Corner', 'Reading Room', 'Study Lounge'], array_column($rooms, 'name'));
        $this->travel(2)->days();
        $this->getJson('/api/focus-rooms/public')->assertOk()->assertJsonCount(5, 'rooms')->assertJsonPath('rooms.0.invite', $rooms[0]['invite']);
        $url = '/api/focus-rooms/'.$rooms[0]['invite'];
        $response = $this->postJson($url.'/join')->assertOk()->assertJsonPath('host_id', null)->assertJsonPath('is_fixed', true)->assertJsonCount(1, 'members');
        $this->assertGreaterThan(now()->timestamp, $response->json('ends_at'));
        $this->patchJson($url.'/settings', ['visibility' => 'private'])->assertForbidden();
        $this->patchJson($url.'/timer', ['action' => 'pause'])->assertForbidden();
        $this->deleteJson($url)->assertForbidden();
        $this->deleteJson($url.'/members/'.$user->id)->assertForbidden();
        $this->deleteJson($url.'/membership')->assertNoContent();
        $this->assertDatabaseCount('focus_rooms', 5);
        app(FixedStudyRooms::class)->ensure();
        $this->getJson('/api/focus-rooms/public')->assertOk()->assertJsonCount(5, 'rooms')->assertJsonPath('rooms.0.invite', $rooms[0]['invite']);
    }

    public function test_full_fixed_rooms_are_hidden_until_a_seat_is_available(): void
    {
        $room = FocusRoom::where('is_fixed', true)->firstOrFail();
        for ($index = 0; $index < 6; $index++) {
            $user = User::factory()->create(['role' => 'user']);
            $this->actingAs($user)->postJson('/api/focus-rooms/'.$room->invite.'/join')->assertOk();
        }
        $next = User::factory()->create(['role' => 'user']);
        $this->actingAs($next)->getJson('/api/focus-rooms/public')->assertOk()->assertJsonCount(4, 'rooms');
        $this->postJson('/api/focus-rooms/'.$room->invite.'/join')->assertConflict();
        $this->travel(91)->seconds();
        $this->getJson('/api/focus-rooms/public')->assertOk()->assertJsonCount(5, 'rooms');
        $this->postJson('/api/focus-rooms/'.$room->invite.'/join')->assertOk()->assertJsonCount(1, 'members');
        $this->assertDatabaseCount('focus_room_memberships', 7);
    }

    public function test_owner_can_transfer_to_a_current_member_and_rejoins_do_not_duplicate_seats(): void
    {
        $host = $this->paidHost();
        $first = User::factory()->create(['role' => 'user']);
        $second = User::factory()->create(['role' => 'user']);
        $invite = $this->actingAs($host)->postJson('/api/focus-rooms', $this->timer)->assertCreated()->json('invite');
        $url = '/api/focus-rooms/'.$invite;
        $this->actingAs($first)->postJson($url.'/join')->assertOk();
        $this->actingAs($second)->postJson($url.'/join')->assertOk();
        $this->actingAs($host)->deleteJson($url.'/membership', ['transfer_to' => 999999])->assertUnprocessable();
        $this->getJson($url)->assertOk()->assertJsonPath('host_id', $host->id);
        $this->deleteJson($url.'/membership', ['transfer_to' => $second->id])->assertNoContent();
        $this->actingAs($first)->getJson($url)->assertOk()->assertJsonPath('host_id', $second->id)->assertJsonCount(2, 'members');
        $this->deleteJson($url.'/membership')->assertNoContent();
        $this->postJson($url.'/join')->assertOk()->assertJsonCount(2, 'members');
        $this->postJson($url.'/join')->assertOk()->assertJsonCount(2, 'members');
        $this->assertDatabaseCount('focus_room_memberships', 3);
    }

    public function test_only_current_owner_can_remove_a_member_and_the_member_cannot_rejoin(): void
    {
        $host = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $other = User::factory()->create(['role' => 'user']);
        $invite = $this->actingAs($host)->postJson('/api/focus-rooms', $this->timer)->assertCreated()->json('invite');
        $url = '/api/focus-rooms/'.$invite;
        $this->actingAs($guest)->postJson($url.'/join')->assertOk();
        $this->actingAs($other)->postJson($url.'/join')->assertOk();
        $room = FocusRoom::where('invite', $invite)->firstOrFail();
        $guestMembership = $room->activeMemberships()->where('user_id', $guest->id)->firstOrFail();
        $guestMembership->update(['media_session' => (string) \Illuminate\Support\Str::uuid(), 'media_connected' => true, 'camera_published' => true, 'microphone_published' => true]);
        $room->update(['task_lists' => [$guest->id => ['items' => [], 'shared' => true]], 'focus_tracking' => [$guest->id => ['seconds' => 25, 'seen' => null]]]);
        $this->actingAs($other)->deleteJson($url.'/members/'.$guest->id)->assertForbidden();
        $this->actingAs($host)->deleteJson($url.'/members/'.$host->id)->assertUnprocessable();
        $this->deleteJson($url.'/members/'.$guest->id)->assertOk()->assertJsonCount(2, 'members')->assertJsonMissing(['id' => $guest->id]);
        $this->assertDatabaseHas('focus_room_memberships', ['user_id' => $guest->id, 'exit_reason' => 'removed', 'media_connected' => false, 'camera_published' => false, 'microphone_published' => false, 'media_session' => null]);
        $this->assertArrayNotHasKey($guest->id, $room->fresh()->task_lists);
        $this->assertSame(25, $room->fresh()->focus_tracking[$guest->id]['seconds']);
        $this->actingAs($guest)->getJson($url)->assertForbidden()->assertJsonPath('message', 'You were removed from this room by the owner.');
        $this->getJson($url.'/preview')->assertForbidden();
        $this->postJson($url.'/join')->assertForbidden();
        $this->postJson($url.'/messages', ['text' => 'No access'])->assertForbidden();
        $this->actingAs($other)->getJson($url)->assertOk()->assertJsonCount(2, 'members');
        $this->actingAs($host)->deleteJson($url.'/membership', ['transfer_to' => $other->id])->assertNoContent();
        $this->actingAs($guest)->postJson($url.'/join')->assertForbidden();
        $this->actingAs($other)->getJson($url)->assertJsonPath('host_id', $other->id);
    }

    public function test_timed_out_members_reconnect_with_a_new_media_identity_and_release_ownership(): void
    {
        $host = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $invite = $this->actingAs($host)->postJson('/api/focus-rooms', $this->timer)->assertCreated()->json('invite');
        $url = '/api/focus-rooms/'.$invite;
        $joined = $this->actingAs($guest)->postJson($url.'/join')->assertOk();
        $oldIdentity = collect($joined->json('members'))->firstWhere('id', $guest->id)['media_identity'];
        $this->travel(91)->seconds();
        $response = $this->getJson($url)->assertOk()->assertJsonCount(1, 'members')->assertJsonPath('host_id', $guest->id);
        $this->assertNotSame($oldIdentity, $response->json('members.0.media_identity'));
    }

    public function test_fixed_timer_catches_up_using_scheduled_phase_ends(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $room = FocusRoom::where('is_fixed', true)->firstOrFail();
        $url = '/api/focus-rooms/'.$room->invite;
        $end = $this->actingAs($user)->postJson($url.'/join')->assertOk()->json('ends_at');
        $this->travel(31)->minutes();
        $room->activeMemberships()->update(['last_seen_at' => now()]);
        $this->getJson($url)->assertOk()->assertJsonPath('phase', 'focus')->assertJsonPath('ends_at', $end + 30 * 60);
    }
}
