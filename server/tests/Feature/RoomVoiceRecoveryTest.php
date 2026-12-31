<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\Support\CreatesStudyHost;
use Tests\TestCase;

class RoomVoiceRecoveryTest extends TestCase
{
    use RefreshDatabase, CreatesStudyHost;

    public function test_voice_transports_batched_candidates_and_departed_room_members_disappear_immediately(): void
    {
        $host = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $settings = ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];
        $invite = $this->actingAs($host)->postJson('/api/focus-rooms', $settings)->assertCreated()->json('invite');
        $url = '/api/focus-rooms/'.$invite;
        $hostVoice = ['token' => (string) Str::uuid(), 'after' => 0, 'muted' => true];
        $guestVoice = ['token' => (string) Str::uuid(), 'after' => 0, 'muted' => true];
        $this->postJson($url.'/voice', $hostVoice)->assertOk();
        $this->actingAs($guest)->postJson($url.'/join')->assertOk();
        $response = $this->postJson($url.'/voice', $guestVoice)->assertOk()->assertJsonCount(2, 'peers');
        $this->assertSame($guest->id, collect($response->json('peers'))->firstWhere('token', $guestVoice['token'])['user_id']);
        $payload = ['candidates' => [['candidate' => 'route-one'], ['candidate' => 'route-two']]];
        $this->postJson($url.'/signals', ['token' => $guestVoice['token'], 'to' => $hostVoice['token'], 'payload' => json_encode($payload)])->assertNoContent();
        $this->actingAs($host)->postJson($url.'/voice', $hostVoice)->assertOk()->assertJsonPath('signals.0.payload', $payload);
        $this->actingAs($guest)->deleteJson($url.'/membership')->assertNoContent();
        $this->actingAs($host)->postJson($url.'/voice', $hostVoice)->assertOk()->assertJsonCount(1, 'peers')->assertJsonCount(0, 'signals');
    }

    public function test_late_leave_from_an_old_voice_token_cannot_remove_a_new_voice_session(): void
    {
        $host = $this->paidHost();
        $settings = ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];
        $invite = $this->actingAs($host)->postJson('/api/focus-rooms', $settings)->assertCreated()->json('invite');
        $url = '/api/focus-rooms/'.$invite;
        $old = ['token' => (string) Str::uuid(), 'after' => 0, 'muted' => true];
        $new = [...$old, 'token' => (string) Str::uuid()];
        $this->postJson($url.'/voice', $old)->assertOk();
        $this->postJson($url.'/voice', [...$old, 'leave' => true])->assertOk()->assertJsonCount(0, 'peers');
        $this->postJson($url.'/voice', $new)->assertOk()->assertJsonPath('peers.0.token', $new['token']);
        $this->postJson($url.'/voice', [...$old, 'leave' => true])->assertOk()->assertJsonCount(1, 'peers')->assertJsonPath('peers.0.token', $new['token']);
    }
}
