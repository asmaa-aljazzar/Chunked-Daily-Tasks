<?php

namespace Tests\Feature;

use App\Models\FocusRoom;
use App\Models\User;
use App\Services\LiveKitTransport;
use App\Services\MediaTokenSigner;
use App\Services\RoomMediaReconciler;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Mockery\MockInterface;
use Tests\Support\CreatesStudyHost;
use Tests\TestCase;

class StudyRoomMediaTest extends TestCase
{
    use RefreshDatabase, CreatesStudyHost;

    private array $timer = ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];
    private array $signed = [];

    private function readyMedia(): void
    {
        config(['focus_rooms.media.enabled' => true, 'focus_rooms.media.api_key' => 'test-key', 'focus_rooms.media.api_secret' => 'test-secret']);
        Cache::put('study-media:watchdog', now()->timestamp, 20);
        $this->mock(MediaTokenSigner::class, function (MockInterface $mock) {
            $mock->shouldReceive('available')->andReturn(true);
            $mock->shouldReceive('sign')->andReturnUsing(function ($claims) { $this->signed[] = $claims; return 'contract-test-token'; });
        });
        Http::preventStrayRequests();
        Http::fake([
            '*/CreateRoom' => Http::response([]), '*/UpdateParticipant' => Http::response([]),
            '*/RemoveParticipant' => Http::response([]), '*/DeleteRoom' => Http::response([]),
        ]);
    }

    private function createRoom(string $policy = 'optional'): FocusRoom
    {
        $host = $this->paidHost();
        $invite = $this->actingAs($host)->postJson('/api/focus-rooms', [...$this->timer, 'camera_policy' => $policy])->assertCreated()->json('invite');
        return FocusRoom::where('invite', $invite)->firstOrFail();
    }

    public function test_empty_media_api_requests_are_json_objects_and_tests_disable_real_media_by_default(): void
    {
        $this->assertFalse((bool) config('focus_rooms.media.enabled'));
        $this->readyMedia();
        Http::fake(['*/ListRooms' => Http::response(['rooms' => []])]);
        $this->assertSame(['rooms' => []], app(LiveKitTransport::class)->rpc('ListRooms', '', []));
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/ListRooms') && $request->body() === '{}');
    }

    public function test_media_tokens_require_membership_current_epoch_and_a_healthy_worker(): void
    {
        $this->readyMedia();
        $room = $this->createRoom();
        $url = '/api/focus-rooms/'.$room->invite;
        $host = auth()->user();
        $session = (string) Str::uuid();
        $input = ['session' => $session, 'epoch' => $room->media_room];
        $this->actingAs(User::factory()->create(['role' => 'user']))->postJson($url.'/media/token', $input)->assertNotFound();
        $this->actingAs($host)->postJson($url.'/media/token', [...$input, 'epoch' => (string) Str::uuid()])->assertConflict();
        $this->postJson($url.'/media/token', $input)->assertOk()->assertHeader('Cache-Control', 'no-store, private')->assertJsonPath('token', 'contract-test-token');
        $claims = collect($this->signed)->first(fn ($claims) => $claims['video']['roomJoin'] ?? false);
        $this->assertSame('chunked_'.$room->media_room, $claims['video']['room']);
        $this->assertSame(['microphone', 'camera'], $claims['video']['canPublishSources']);
        $this->assertFalse($claims['video']['canPublishData']);
        $this->postJson($url.'/voice', ['token' => (string) Str::uuid(), 'muted' => true, 'after' => 0])->assertConflict();
        $this->assertArrayNotHasKey('roomAdmin', $claims['video']);
        $this->assertSame(60, $claims['exp'] - $claims['iat']);
        $this->postJson($url.'/media/token', [...$input, 'session' => (string) Str::uuid()])->assertConflict();
        $this->postJson($url.'/media/leave', $input)->assertNoContent();
        $this->postJson($url.'/media/token', [...$input, 'session' => (string) Str::uuid()])->assertOk();
        Cache::forget('study-media:watchdog');
        $this->postJson($url.'/media/token', $input)->assertServiceUnavailable();
    }

    public function test_explicit_reconnect_replaces_orphaned_reservation_without_a_stale_leave_disconnecting_it(): void
    {
        $this->readyMedia();
        $room = $this->createRoom();
        $url = '/api/focus-rooms/'.$room->invite;
        $old = ['session' => (string) Str::uuid(), 'epoch' => $room->media_room];
        $previousIdentity = $this->postJson($url.'/media/token', $old)->assertOk()->json('identity');
        $member = $room->activeMemberships()->firstOrFail();
        $member->update(['media_connected' => true, 'camera_published' => true, 'microphone_published' => true]);
        $next = ['session' => (string) Str::uuid(), 'epoch' => $room->media_room];
        $this->postJson($url.'/media/token', $next)->assertConflict();
        $newIdentity = $this->postJson($url.'/media/token', [...$next, 'takeover' => true])->assertOk()->json('identity');
        $this->assertNotSame($previousIdentity, $newIdentity);
        $member->refresh();
        $this->assertSame($next['session'], $member->media_session);
        $this->assertFalse($member->camera_published);
        $this->assertFalse($member->microphone_published);
        $this->assertFalse($member->media_connected);
        $this->postJson($url.'/media/leave', $old)->assertNoContent();
        $this->assertSame($next['session'], $member->fresh()->media_session);
        $this->postJson($url.'/media/token', $old)->assertConflict();
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/RemoveParticipant') && $request['identity'] === $previousIdentity);
    }

    public function test_required_policy_needs_confirmation_rotates_media_and_gives_a_grace_period(): void
    {
        $this->readyMedia();
        $room = $this->createRoom();
        $host = auth()->user();
        $guest = User::factory()->create(['role' => 'user']);
        $url = '/api/focus-rooms/'.$room->invite;
        $this->actingAs($guest)->postJson($url.'/join')->assertOk();
        $this->patchJson($url.'/settings', ['camera_policy' => 'required', 'confirm_camera_required' => true])->assertForbidden();
        $this->actingAs($host)->patchJson($url.'/settings', ['camera_policy' => 'required'])->assertUnprocessable();
        $response = $this->patchJson($url.'/settings', ['camera_policy' => 'required', 'confirm_camera_required' => true])->assertOk()->assertJsonPath('camera_policy', 'required');
        $this->assertNotSame($room->media_room, $response->json('media.epoch'));
        $member = $room->activeMemberships()->where('user_id', $guest->id)->firstOrFail();
        $this->assertSame(60, $member->camera_deadline->timestamp - now()->timestamp);
        $grants = app(LiveKitTransport::class)->permissions($room->fresh(), $member);
        $this->assertFalse($grants['canSubscribe']);
        $member->camera_published = true;
        $this->assertTrue(app(LiveKitTransport::class)->permissions($room->fresh(), $member)['canSubscribe']);
        $this->travel(61)->seconds();
        $this->actingAs($guest)->getJson($url)->assertNotFound();
    }

    public function test_disabled_cameras_and_closed_microphones_are_enforced_in_media_grants(): void
    {
        $this->readyMedia();
        $room = $this->createRoom('disabled');
        $member = $room->activeMemberships()->firstOrFail();
        $media = app(LiveKitTransport::class);
        $this->assertSame(['microphone'], $media->permissions($room, $member)['canPublishSources']);
        $this->patchJson('/api/focus-rooms/'.$room->invite.'/settings', ['voice_open' => false])->assertOk();
        $permissions = $media->permissions($room->fresh(), $member);
        $this->assertFalse($permissions['canPublish']);
        $this->assertSame([], $permissions['canPublishSources']);
    }

    public function test_timer_settings_cannot_bypass_camera_policy_and_capacity_changes_rotate_media(): void
    {
        $this->readyMedia();
        $room = $this->createRoom();
        $url = '/api/focus-rooms/'.$room->invite;
        $this->patchJson($url.'/timer-settings', [...$this->timer, 'camera_policy' => 'disabled'])->assertUnprocessable();
        $this->assertSame('optional', $room->fresh()->camera_policy);
        $response = $this->patchJson($url.'/timer-settings', [...$this->timer, 'member_limit' => 4])->assertOk()->assertJsonPath('member_limit', 4);
        $this->assertNotSame($room->media_room, $response->json('media.epoch'));
    }

    public function test_webhook_rejects_invalid_signatures_before_changing_media_state(): void
    {
        $this->readyMedia();
        $room = $this->createRoom();
        $this->mock(MediaTokenSigner::class, function (MockInterface $mock) {
            $mock->shouldReceive('available')->andReturn(true);
            $mock->shouldReceive('webhook')->once()->andReturnUsing(fn () => abort(401));
        });
        $member = $room->activeMemberships()->firstOrFail();
        $this->postJson('/api/focus-room-media/webhook', ['event' => 'track_published', 'room' => ['name' => 'chunked_'.$room->media_room], 'participant' => ['identity' => $member->media_identity], 'track' => ['source' => 'CAMERA']], ['Authorization' => 'untrusted'])->assertUnauthorized();
        $this->assertFalse($member->fresh()->camera_published);
    }

    public function test_watchdog_removes_orphan_rooms_and_unknown_participants_and_updates_permissions(): void
    {
        $this->readyMedia();
        $room = $this->createRoom('required');
        $member = $room->activeMemberships()->firstOrFail();
        $member->update(['media_session' => (string) Str::uuid()]);
        $name = 'chunked_'.$room->media_room;
        $orphan = 'chunked_'.Str::uuid();
        Http::fake([
            '*/ListRooms' => Http::response(['rooms' => [['name' => $name], ['name' => $orphan]]]),
            '*/ListParticipants' => Http::response(['participants' => [
                ['identity' => $member->media_identity, 'sid' => 'PA_valid', 'tracks' => [['source' => 'CAMERA', 'muted' => false]]],
                ['identity' => 'unknown', 'sid' => 'PA_unknown', 'tracks' => []],
            ]]),
            '*/twirp/livekit.RoomService/*' => Http::response([]),
        ]);
        app(RoomMediaReconciler::class)->tick();
        $this->assertTrue($member->fresh()->camera_published);
        $this->assertNull($member->fresh()->camera_deadline);
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/DeleteRoom') && $request['room'] === $orphan);
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/RemoveParticipant') && $request['identity'] === 'unknown');
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/UpdateParticipant') && $request['permission']['canSubscribe'] === true);
    }

    public function test_cloud_room_disappearing_during_reconciliation_keeps_watchdog_healthy(): void
    {
        $this->readyMedia();
        $room = $this->createRoom();
        $member = $room->activeMemberships()->firstOrFail();
        $member->update(['media_connected' => true, 'camera_published' => true]);
        Http::fake([
            '*/ListRooms' => Http::response(['rooms' => [['name' => 'chunked_'.$room->media_room]]]),
            '*/ListParticipants' => Http::response(['code' => 'not_found', 'msg' => 'room not found'], 404),
        ]);
        Cache::forget('study-media:watchdog');
        app(RoomMediaReconciler::class)->tick();
        $this->assertTrue(app(LiveKitTransport::class)->ready());
        $this->assertFalse($member->fresh()->media_connected);
        $this->assertFalse($member->fresh()->camera_published);
    }

    public function test_cloud_room_list_failure_is_not_treated_as_normal_departure(): void
    {
        $this->readyMedia();
        Http::fake(['*/ListRooms' => Http::response(['code' => 'not_found'], 404)]);
        $this->expectException(\Illuminate\Http\Client\RequestException::class);
        app(LiveKitTransport::class)->rpc('ListRooms', '', []);
    }

    public function test_custom_backgrounds_are_private_and_uploads_require_an_entitlement(): void
    {
        Storage::fake('local');
        $free = User::factory()->create(['role' => 'user']);
        $owner = $this->paidHost();
        $id = (string) Str::uuid();
        $path = 'camera-backgrounds/'.$owner->id.'/'.$id.'.png';
        Storage::disk('local')->put($path, 'private-image');
        DB::table('focus_camera_backgrounds')->insert(['id' => $id, 'user_id' => $owner->id, 'path' => $path, 'mime_type' => 'image/png', 'bytes' => 13, 'created_at' => now(), 'updated_at' => now()]);
        $this->actingAs($free)->postJson('/api/camera-backgrounds')->assertForbidden();
        $this->getJson('/api/camera-backgrounds')->assertOk()->assertJsonCount(0, 'backgrounds');
        $this->getJson('/api/camera-backgrounds/'.$id)->assertForbidden();
        $this->deleteJson('/api/camera-backgrounds/'.$id)->assertNotFound();
        $this->actingAs($owner)->get('/api/camera-backgrounds/'.$id)->assertOk()->assertHeader('Content-Type', 'image/png')->assertHeader('Cache-Control', 'no-store, private');
        $this->deleteJson('/api/camera-backgrounds/'.$id)->assertNoContent();
        Storage::disk('local')->assertMissing($path);
    }

    public function test_global_media_pause_keeps_rooms_and_saved_permissions_but_blocks_calls(): void
    {
        $this->readyMedia();
        $room = $this->createRoom('required');
        $host = auth()->user();
        $url = '/api/focus-rooms/'.$room->invite;
        $member = $room->activeMemberships()->firstOrFail();
        $member->update(['media_session' => (string) Str::uuid(), 'media_connected' => true, 'camera_published' => true, 'microphone_published' => true, 'camera_deadline' => now()->subSecond()]);
        config(['focus_rooms.media.paused' => true]);
        $this->getJson('/api/focus-rooms/capabilities')->assertOk()->assertJsonPath('media.enabled', false)->assertJsonPath('media.paused', true)->assertJsonPath('camera_policies', ['disabled']);
        $this->getJson($url)->assertOk()->assertJsonPath('camera_policy', 'disabled')->assertJsonPath('voice_open', false)->assertJsonPath('media.paused', true);
        $this->assertNull($member->fresh()->left_at);
        $this->postJson($url.'/media/token', ['session' => (string) Str::uuid(), 'epoch' => $room->media_room])->assertServiceUnavailable();
        $this->postJson($url.'/voice', ['token' => (string) Str::uuid(), 'muted' => true, 'after' => 0])->assertForbidden();
        $this->patchJson($url.'/settings', ['voice_open' => true])->assertUnprocessable();
        $this->patchJson($url.'/settings', ['camera_policy' => 'optional'])->assertUnprocessable();
        $this->patchJson($url.'/settings', ['chat_open' => true])->assertOk();
        $this->assertSame('required', $room->fresh()->camera_policy);
        $this->assertTrue($room->fresh()->voice_open);
        $guest = User::factory()->create(['role' => 'user']);
        $this->actingAs($guest)->postJson($url.'/join')->assertOk()->assertJsonPath('camera_policy', 'disabled');
        $this->assertNull($room->activeMemberships()->where('user_id', $guest->id)->firstOrFail()->camera_deadline);
        $this->actingAs($host)->postJson('/api/focus-rooms', [...$this->timer, 'camera_policy' => 'optional'])->assertUnprocessable();
        $this->postJson('/api/focus-rooms', [...$this->timer, 'camera_policy' => 'disabled'])->assertCreated()->assertJsonPath('voice_open', false)->assertJsonPath('media.enabled', false);
        Http::fake(['*/ListRooms' => Http::response(['rooms' => [['name' => 'chunked_'.$room->media_room], ['name' => 'unrelated']]]), '*/DeleteRoom' => Http::response([])]);
        app(RoomMediaReconciler::class)->tick();
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/DeleteRoom') && $request['room'] === 'chunked_'.$room->media_room);
        Http::assertNotSent(fn ($request) => str_ends_with($request->url(), '/DeleteRoom') && $request['room'] === 'unrelated');
        $this->assertNull($member->fresh()->media_session);
        $this->assertFalse($member->fresh()->media_connected);
        $this->assertNotNull($room->fresh());
        config(['focus_rooms.media.paused' => false]);
        Cache::put('study-media:watchdog', now()->timestamp, 20);
        $this->getJson($url)->assertOk()->assertJsonPath('camera_policy', 'required')->assertJsonPath('voice_open', true)->assertJsonPath('media.enabled', true);
    }
}
