<?php

namespace Tests\Feature;

use App\Models\FocusRoom;
use App\Models\User;
use App\Support\ActivityDays;
use App\Support\FocusHistory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\Support\CreatesStudyHost;
use Tests\TestCase;

class FocusRoomNotesTest extends TestCase
{
    use RefreshDatabase, CreatesStudyHost;

    private function room(User $host): array
    {
        return $this->actingAs($host)->postJson('/api/focus-rooms', ['name' => 'Notes test', 'focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false, 'member_limit' => 6])->assertCreated()->json();
    }

    public function test_day_task_sharing_is_explicit_owned_and_updates_live(): void
    {
        $host = $this->paidHost();
        $room = $this->room($host);
        $url = '/api/focus-rooms/'.$room['invite'];
        $date = ActivityDays::today($host)->toDateString();
        $shared = $host->tasks()->create(['title' => 'Shared task', 'description' => 'Private description', 'planned_date' => $date, 'sort_order' => 0]);
        $private = $host->tasks()->create(['title' => 'Private task', 'planned_date' => $date, 'sort_order' => 1]);
        $guest = User::factory()->create(['role' => 'user']);
        $this->actingAs($guest)->postJson($url.'/join')->assertOk()->assertJsonCount(0, 'shared_tasks');
        $this->actingAs($host)->patchJson($url.'/day-tasks', ['shared' => true, 'chunk_id' => null, 'task_ids' => [$shared->id, 999999]])->assertOk();
        $response = $this->actingAs($guest)->getJson($url)->assertOk()->assertJsonCount(1, 'shared_tasks.0.items')->assertJsonPath('shared_tasks.0.items.0.title', 'Shared task');
        $this->assertArrayNotHasKey('description', $response->json('shared_tasks.0.items.0'));
        $this->assertStringNotContainsString($private->title, $response->getContent());
        $shared->update(['completed_at' => now()]);
        $this->getJson($url)->assertJsonPath('shared_tasks.0.items.0.done', true);
        $this->patchJson('/api/tasks/'.$shared->id, ['title' => 'Unauthorized edit'])->assertNotFound();
        $this->actingAs($host)->patchJson($url.'/day-tasks', ['shared' => false, 'chunk_id' => null, 'task_ids' => []])->assertOk();
        $this->actingAs($guest)->getJson($url)->assertJsonCount(0, 'shared_tasks');
        $outsider = User::factory()->create(['role' => 'user']);
        $this->actingAs($outsider)->patchJson($url.'/day-tasks', ['shared' => true, 'chunk_id' => null, 'task_ids' => []])->assertNotFound();
    }

    public function test_running_room_duration_changes_keep_elapsed_time(): void
    {
        $this->freezeTime();
        $host = $this->paidHost();
        $room = $this->room($host);
        $url = '/api/focus-rooms/'.$room['invite'];
        $this->patchJson($url.'/timer', ['action' => 'start'])->assertOk();
        $this->travel(6)->minutes();
        $this->patchJson($url.'/timer-settings', ['name' => 'Notes test', 'member_limit' => 6, 'focus' => 30, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => true])->assertOk()->assertJsonPath('remaining', 1440);
        $this->getJson($url)->assertJsonPath('settings.autoStart', true)->assertJsonPath('remaining', 1440);
    }

    public function test_reset_today_preserves_other_users_and_past_history(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $other = User::factory()->create(['role' => 'user']);
        FocusHistory::record($user, (string) Str::uuid(), 120, now()->timestamp);
        FocusHistory::record($user, (string) Str::uuid(), 120, now()->subDay()->timestamp);
        FocusHistory::record($other, (string) Str::uuid(), 120, now()->timestamp);
        $this->actingAs($user)->deleteJson('/api/focus-history/today')->assertNoContent();
        $this->assertSame(1, DB::table('focus_sessions')->where('user_id', $user->id)->count());
        $this->assertSame(1, DB::table('focus_sessions')->where('user_id', $other->id)->count());
    }

    public function test_local_fixture_rooms_exercise_full_room_discovery_and_join(): void
    {
        $this->app->detectEnvironment(fn () => 'local');
        $owner = User::factory()->create(['role' => 'user']);
        $this->artisan('study:fixtures', ['owner' => $owner->email])->assertSuccessful();
        $full = FocusRoom::where('name', '[Local test] Full room')->firstOrFail();
        $near = FocusRoom::where('name', '[Local test] One seat left')->firstOrFail();
        $guest = User::factory()->create(['role' => 'user']);
        $directory = $this->actingAs($guest)->getJson('/api/focus-rooms/public')->assertOk()->json('rooms');
        $this->assertContains($near->invite, array_column($directory, 'invite'));
        $this->assertNotContains($full->invite, array_column($directory, 'invite'));
        $this->postJson('/api/focus-rooms/'.$full->join_code.'/join')->assertConflict();
        $this->postJson('/api/focus-rooms/'.$near->join_code.'/join')->assertOk()->assertJsonCount(6, 'members');
    }
}
