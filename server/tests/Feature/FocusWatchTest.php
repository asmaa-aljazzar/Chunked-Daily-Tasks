<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\CreatesStudyHost;
use Tests\TestCase;

class FocusWatchTest extends TestCase
{
    use RefreshDatabase, CreatesStudyHost;

    private array $video = ['url' => 'https://www.youtube.com/watch?v=abcDEF12345', 'label' => 'Study lesson'];

    public function test_personal_watch_authentication_and_free_limits_are_enforced(): void
    {
        $this->getJson('/api/focus-watch')->assertUnauthorized();
        $free = User::factory()->create(['role' => 'user']);
        $this->actingAs($free)->putJson('/api/focus-watch', ['items' => [$this->video]])->assertOk()
            ->assertJsonPath('state.items.0.url', 'https://www.youtube-nocookie.com/embed/abcDEF12345');
        $this->putJson('/api/focus-watch', ['items' => [$this->video, $this->video]])->assertUnprocessable();
        $this->putJson('/api/focus-watch', ['items' => [['url' => 'https://www.youtube.com/playlist?list=PL_example']]])->assertUnprocessable();
        $this->putJson('/api/focus-watch', ['items' => [['url' => 'https://example.com/watch?v=abcDEF12345']]])->assertUnprocessable();
        $other = User::factory()->create(['role' => 'user']);
        $this->actingAs($other)->getJson('/api/focus-watch')->assertOk()->assertJsonPath('state', null);
    }

    public function test_paid_watch_queues_and_playlists_are_saved_with_playback_state(): void
    {
        $host = $this->paidHost();
        $this->actingAs($host)->putJson('/api/focus-watch', ['items' => [$this->video, ['url' => 'https://www.youtube.com/watch?v=abcDEF12345&list=PL_example']], 'index' => 1, 'playing' => true, 'position' => 45, 'auto_advance'=>false])
            ->assertOk()->assertJsonPath('state.index', 1)->assertJsonPath('state.playing', true)->assertJsonPath('state.auto_advance',false)
            ->assertJsonPath('state.items.1.url', 'https://www.youtube-nocookie.com/embed/videoseries?list=PL_example');
        $this->getJson('/api/focus-watch')->assertOk()->assertJsonCount(2, 'state.items')->assertJsonPath('state.auto_advance',false);
    }

    public function test_room_watch_is_owned_but_free_members_can_follow_it(): void
    {
        $host = $this->paidHost();
        $settings = ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];
        $room = $this->actingAs($host)->postJson('/api/focus-rooms', [...$settings, 'name' => 'Watch room', 'member_limit' => 4, 'camera_policy' => 'disabled'])->assertCreated()->json();
        $url = '/api/focus-rooms/'.$room['invite'];
        $this->assertMatchesRegularExpression('/^[A-Z]{6}$/', $room['join_code']);
        $this->putJson($url.'/watch', ['items' => [$this->video], 'playing' => true, 'position' => 20])->assertOk()->assertJsonPath('watch_state.playing', true);
        $guest = User::factory()->create(['role' => 'user']);
        $this->actingAs($guest)->getJson('/api/focus-rooms/'.$room['join_code'].'/preview')->assertOk()->assertJsonPath('invite', $room['invite']);
        $this->postJson('/api/focus-rooms/'.$room['join_code'].'/join')->assertOk()->assertJsonPath('watch_state.items.0.label', 'Study lesson');
        $this->putJson($url.'/watch', ['items' => []])->assertForbidden();
        $this->getJson($url)->assertOk()->assertJsonPath('watch_state.position', 20);
    }

    public function test_beta_host_playlist_is_visible_to_existing_free_guest_without_rejoining(): void
    {
        $host = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);
        $guest = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);
        $this->app['env'] = 'staging';
        config(['app.beta_testing' => true, 'app.beta_testing_user_ids' => (string) $host->id, 'sanctum.stateful' => ['localhost']]);
        $this->actingAs($host)->withHeaders(['Origin' => 'http://localhost'])->withSession([])
            ->withCredentials()->withCookie(config('session.cookie'), session()->getId())->withHeader('X-CSRF-TOKEN', session()->token());
        $this->patchJson('/api/user/appearance-testing', ['enabled' => true])->assertOk();
        $room = $this->postJson('/api/focus-rooms', ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false, 'name' => 'Beta Watch room', 'member_limit' => 4, 'camera_policy' => 'disabled'])->assertCreated()->json();
        $url = '/api/focus-rooms/'.$room['invite'];
        $this->actingAs($guest)->postJson($url.'/join')->assertOk();
        $this->getJson($url)->assertOk()->assertJsonPath('watch_state', null);
        $queue = ['items' => [['url' => 'https://www.youtube.com/playlist?list=PL_example', 'label' => 'Study playlist']], 'enabled' => true, 'playing' => true, 'playlist_index' => 2, 'position' => 15];
        $this->actingAs($host)->putJson($url.'/watch', $queue)->assertOk()->assertJsonCount(1, 'watch_state.items');
        $this->actingAs($guest)->getJson($url)->assertOk()
            ->assertJsonPath('watch_state.items.0.label', 'Study playlist')
            ->assertJsonPath('watch_state.playing', true)->assertJsonPath('watch_state.playlist_index', 2)
            ->assertJsonPath('watch_entitlements.playlists', true);
        $this->putJson($url.'/watch', $queue)->assertForbidden();
        $this->putJson('/api/focus-watch', $queue)->assertUnprocessable();
        $this->actingAs($host)->patchJson('/api/user/appearance-testing', ['enabled' => false])->assertOk();
        $this->actingAs($guest)->getJson($url)->assertOk()->assertJsonCount(0, 'watch_state.items')
            ->assertJsonPath('watch_state.playing', false);
    }

    public function test_expired_plan_does_not_keep_paid_watch_features_active(): void
    {
        $host = $this->paidHost();
        $this->actingAs($host)->putJson('/api/focus-watch', ['items' => [$this->video, ['url' => 'https://www.youtube.com/playlist?list=PL_example']], 'index' => 1, 'playing' => true])->assertOk();
        \Illuminate\Support\Facades\DB::table('subscriptions')->where('user_id', $host->id)->update(['ends_at' => now()->subMinute()]);
        $this->getJson('/api/focus-watch')->assertOk()->assertJsonCount(1, 'state.items')->assertJsonPath('state.playing', false);
        $this->putJson('/api/focus-watch', ['items' => [$this->video, $this->video]])->assertUnprocessable();
    }
}
