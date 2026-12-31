<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use Tests\Support\CreatesStudyHost;

class FocusRoomTest extends TestCase
{
    use RefreshDatabase;
    use CreatesStudyHost;

    public function test_focus_sound_catalog_does_not_grant_free_users_access_to_premium_audio(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->getJson('/api/focus-sounds')->assertOk()
            ->assertJsonPath('sounds.0.path', '/api/focus-sounds/window-rain')
            ->assertJsonPath('sounds.1.premium', true)
            ->assertJsonPath('sounds.1.path', null)
            ->assertJsonPath('sounds.2.path', '/api/focus-sounds/fireplace')
            ->assertJsonPath('sounds.3.type', 'spotify');
        $this->get('/api/focus-sounds/window-rain')->assertOk()->assertHeader('Content-Type', 'audio/wav');
        $this->getJson('/api/focus-sounds/forest-wind')->assertForbidden();
        $this->get('/api/focus-sounds/fireplace')->assertOk()->assertHeader('Content-Type', 'audio/wav');
    }

    public function test_link_members_share_the_host_timer_and_the_host_can_close_the_room(): void
    {
        $this->freezeTime();
        $host = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $settings = ['focus' => 1, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];

        $invite = $this->actingAs($host)->postJson('/api/focus-rooms', $settings)->assertCreated()->json('invite');
        $room = '/api/focus-rooms/'.$invite;
        $this->actingAs($guest)->getJson($room)->assertNotFound();
        $this->postJson($room.'/join')->assertOk()->assertJsonCount(2, 'members');
        $this->postJson($room.'/join')->assertOk()->assertJsonCount(2, 'members');
        $this->patchJson($room.'/timer', ['action' => 'start'])->assertForbidden();

        $started = $this->actingAs($host)->patchJson($room.'/timer', ['action' => 'start'])->assertOk()->json('ends_at');
        $this->actingAs($guest)->getJson($room)->assertOk()->assertJsonPath('ends_at', $started);
        $this->travel(20)->seconds();
        $this->actingAs($host)->patchJson($room.'/timer', ['action' => 'pause'])->assertOk()
            ->assertJsonPath('ends_at', null)->assertJsonPath('remaining', 40);
        $this->patchJson($room.'/timer', ['action' => 'reset'])->assertOk()->assertJsonPath('remaining', 60);
        $this->patchJson($room.'/timer', ['action' => 'start'])->assertOk();
        $this->travel(61)->seconds();
        $this->actingAs($guest)->getJson($room)->assertOk()->assertJsonPath('phase', 'short')->assertJsonPath('completed', 1);
        $this->deleteJson($room.'/membership')->assertNoContent();
        $this->getJson($room)->assertNotFound();
        $this->postJson($room.'/join')->assertOk();

        $this->actingAs($host)->deleteJson($room)->assertNoContent();
        $this->actingAs($guest)->postJson($room.'/join')->assertNotFound();
    }

    public function test_room_permissions_protect_chat_and_voice_and_the_host_can_leave_for_solo(): void
    {
        $host = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $settings = ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];
        $invite = $this->actingAs($host)->postJson('/api/focus-rooms', $settings)->assertCreated()->json('invite');
        $room = '/api/focus-rooms/'.$invite;
        $hostVoice = ['token' => (string) \Illuminate\Support\Str::uuid(), 'after' => 0, 'muted' => false];
        $guestVoice = ['token' => (string) \Illuminate\Support\Str::uuid(), 'after' => 0, 'muted' => false];

        $this->actingAs($guest)->postJson($room.'/messages', ['text' => 'Hello'])->assertNotFound();
        $this->postJson($room.'/join')->assertOk();
        $this->patchJson($room.'/settings', ['chat_open' => false])->assertForbidden();
        $this->postJson($room.'/messages', ['text' => 'Hello'])->assertOk()->assertJsonPath('messages.0.text', 'Hello');
        $this->postJson($room.'/voice', $guestVoice)->assertOk();
        $this->actingAs($host)->postJson($room.'/voice', $hostVoice)->assertOk()->assertJsonCount(2, 'peers');
        $this->postJson($room.'/signals', [
            'token' => $hostVoice['token'], 'to' => $guestVoice['token'], 'payload' => '{"candidate":{"candidate":"test"}}',
        ])->assertNoContent();
        $this->actingAs($guest)->postJson($room.'/voice', $guestVoice)->assertOk()
            ->assertJsonPath('signals.0.sender', $hostVoice['token']);

        $this->actingAs($host)->patchJson($room.'/settings', ['voice_open' => false, 'chat_open' => false])->assertOk();
        $this->actingAs($guest)->postJson($room.'/voice', $guestVoice)->assertForbidden();
        $this->postJson($room.'/messages', ['text' => 'Closed'])->assertForbidden();
        $this->actingAs($host)->deleteJson($room.'/membership')->assertNoContent();
        $this->actingAs($guest)->getJson($room)->assertOk()->assertJsonPath('host_id', $guest->id)->assertJsonCount(1, 'members');
    }

    public function test_capacity_timer_settings_and_task_list_visibility(): void
    {
        $host = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $settings = ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];
        $invite = $this->actingAs($host)->postJson('/api/focus-rooms', [
            ...$settings, 'name' => 'Evening study', 'member_limit' => 2,
        ])->assertCreated()->assertJsonPath('name', 'Evening study')->json('invite');
        $room = '/api/focus-rooms/'.$invite;
        $tasks = [['id' => (string) \Illuminate\Support\Str::uuid(), 'title' => 'Read chapter', 'done' => false]];
        $this->actingAs($guest)->postJson($room.'/join')->assertOk();
        $this->putJson($room.'/tasks', ['scope' => 'personal', 'items' => $tasks])->assertOk()->assertJsonPath('my_tasks.items', $tasks);
        $this->putJson($room.'/tasks', ['scope' => 'room', 'items' => $tasks])->assertForbidden();
        $this->patchJson($room.'/timer-settings', $settings)->assertForbidden();
        $this->actingAs($host)->getJson($room)->assertOk()->assertJsonCount(0, 'shared_tasks');
        $this->putJson($room.'/tasks', ['scope' => 'room', 'items' => $tasks])->assertOk();
        $this->patchJson($room.'/timer-settings', [...$settings, 'focus' => 30])->assertOk()->assertJsonPath('remaining', 1800);
        $this->actingAs($guest)->putJson($room.'/tasks', ['scope' => 'personal', 'items' => $tasks, 'shared' => true])
            ->assertOk()->assertJsonPath('room_tasks', $tasks);
        $this->actingAs($host)->getJson($room)->assertOk()->assertJsonPath('shared_tasks.0.items', $tasks);
        $this->actingAs(User::factory()->create(['role' => 'user']))->postJson($room.'/join')->assertConflict();
    }

    public function test_focus_history_deduplicates_personal_sessions_and_counts_a_followed_room_timer(): void
    {
        $this->freezeTime();
        $host = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $settings = ['focus' => 1, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];
        $personal = ['key' => (string) \Illuminate\Support\Str::uuid(), 'seconds' => 125, 'ended_at' => now()->timestamp];
        $this->actingAs($host)->postJson('/api/focus-history', $personal)->assertNoContent();
        $this->postJson('/api/focus-history', $personal)->assertNoContent();
        $invite = $this->postJson('/api/focus-rooms', $settings)->assertCreated()->json('invite');
        $room = '/api/focus-rooms/'.$invite;
        $this->actingAs($guest)->postJson($room.'/join')->assertOk();
        $this->actingAs($host)->patchJson($room.'/timer', ['action' => 'start'])->assertOk();
        $this->getJson($room.'?following=1')->assertOk();
        for ($index = 0; $index < 10; $index++) {
            $this->travel(6)->seconds();
            $this->actingAs($guest)->getJson($room.'?following=0')->assertOk();
            $this->actingAs($host)->getJson($room.'?following=1')->assertOk();
        }
        $this->getJson('/api/focus-history')->assertOk()->assertExactJson(['week' => 185, 'month' => 185, 'year' => 185]);
        $this->actingAs($guest)->getJson('/api/focus-history')->assertOk()->assertExactJson(['week' => 0, 'month' => 0, 'year' => 0]);
    }
}
