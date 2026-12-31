<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\FocusHistory;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class PersonalInsightsTest extends TestCase
{
    use RefreshDatabase;

    private function user(bool $premium = true): User
    {
        $user = User::factory()->create(['role' => 'user', 'created_at' => '2024-01-01 00:00:00']);
        $user->settings()->firstOrNew()->forceFill(['timezone' => 'Asia/Amman'])->save();
        if ($premium) {
            $plan = \App\Models\Plan::create(['name' => 'Premium', 'price' => 5, 'currency' => 'JOD', 'billing_interval' => 'month', 'is_active' => true]);
            $user->subscriptions()->forceCreate(['plan_id' => $plan->id, 'status' => 'active', 'starts_at' => now()->subDay(), 'ends_at' => now()->addMonth()]);
        }
        return $user;
    }

    public function test_insights_require_authentication_and_bounded_periods(): void
    {
        $this->getJson('/api/insights')->assertUnauthorized();
        $this->actingAs($this->user())->getJson('/api/insights?days=365')->assertUnprocessable();
    }

    public function test_free_no_plan_and_expired_subscriptions_cannot_read_insights(): void
    {
        $user = $this->user(false);
        $this->actingAs($user)->getJson('/api/insights')->assertForbidden()->assertJsonMissingPath('current');
        $free = \App\Models\Plan::create(['name' => 'Free', 'price' => 0, 'currency' => 'JOD', 'billing_interval' => 'month', 'is_active' => true]);
        $user->subscriptions()->forceCreate(['plan_id' => $free->id, 'status' => 'active']);
        $this->getJson('/api/insights')->assertForbidden();
        $paid = \App\Models\Plan::create(['name' => 'Premium', 'price' => 5, 'currency' => 'JOD', 'billing_interval' => 'month', 'is_active' => true]);
        $user->subscriptions()->forceCreate(['plan_id' => $paid->id, 'status' => 'active', 'ends_at' => now()->subDay()]);
        $this->getJson('/api/insights')->assertForbidden();
    }

    public function test_empty_month_uses_complete_local_days_and_zero_counts(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-28T00:30:00+03:00'));
        $this->actingAs($this->user())->getJson('/api/insights?days=30')->assertOk()
            ->assertJsonPath('start_date', '2026-11-28')->assertJsonPath('end_date', '2026-12-27')
            ->assertJsonPath('current.focus_seconds', 0)->assertJsonPath('current.habit_due', 0)
            ->assertJsonCount(30, 'daily')->assertJsonCount(7, 'heatmap')->assertJsonCount(4, 'focus_bands');
    }

    public function test_owned_metrics_exclude_today_and_respect_timezone_habit_targets_and_freezes(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-28T12:00:00+03:00'));
        $user = $this->user();
        $other = $this->user();
        foreach ([[$user, '2026-12-21T10:00:00+03:00', 1800], [$user, '2026-12-20T10:00:00+03:00', 600], [$user, '2026-12-28T09:00:00+03:00', 900], [$other, '2026-12-22T10:00:00+03:00', 3600]] as [$owner, $date, $seconds]) {
            FocusHistory::record($owner, (string) Str::uuid(), $seconds, CarbonImmutable::parse($date)->timestamp);
        }
        DB::table('focus_sessions')->where('user_id', $user->id)->where('focused_seconds', 1800)->update(['planned_date' => '2026-12-19']);
        $goal = $user->goals()->create(['title' => 'Learn']);
        $user->tasks()->create(['title' => 'Done', 'planned_date' => '2026-12-22', 'completed_at' => '2026-12-22 09:00:00', 'priority' => 'high', 'goal_id' => $goal->id]);
        $user->tasks()->create(['title' => 'Later', 'planned_date' => '2026-12-23', 'completed_at' => '2026-12-28 09:00:00', 'priority' => 'medium']);
        $other->tasks()->create(['title' => 'Other', 'planned_date' => '2026-12-22', 'priority' => 'high']);
        $habit = $user->habits()->forceCreate(['title' => 'Walk', 'weekdays' => [1, 2, 3], 'daily_target' => 10, 'created_at' => '2026-12-20 00:00:00']);
        DB::table('habit_completions')->insert(['habit_id' => $habit->id, 'completed_on' => '2026-12-21', 'completed_count' => 5, 'target_count' => 5]);
        DB::table('habit_completions')->insert(['habit_id' => $habit->id, 'completed_on' => '2026-12-22', 'completed_count' => 4, 'target_count' => 5]);
        DB::table('habit_freezes')->insert(['user_id' => $user->id, 'habit_id' => $habit->id, 'frozen_on' => '2026-12-23']);
        DB::table('reflection_pages')->insert(['user_id' => $user->id, 'written_on' => '2026-12-22', 'title' => 'Private', 'preview' => 'PRIVATE NOTE', 'font' => 'handwriting', 'ink' => 'theme', 'content' => '[]']);
        $response = $this->actingAs($user)->getJson('/api/insights?days=7')->assertOk()
            ->assertJsonPath('current.focus_seconds', 1800)->assertJsonPath('previous.focus_seconds', 600)
            ->assertJsonPath('heatmap.0.1', 1800)->assertJsonPath('current.planned', 2)->assertJsonPath('current.completed', 1)
            ->assertJsonPath('priorities.high.completed', 1)->assertJsonPath('current.habit_due', 2)
            ->assertJsonPath('current.habit_done', 1)->assertJsonPath('current.frozen', 1)
            ->assertJsonPath('current.reflection_days', 1)->assertJsonPath('goals.0.completed', 1);
        $this->assertStringNotContainsString('PRIVATE NOTE', $response->getContent());
    }

    public function test_corrupted_historical_start_is_not_attributed_to_the_current_week(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-31T12:00:00+03:00'));
        $user = $this->user();
        $other = $this->user();
        $historicalStart = '2024-01-01 10:30:00';
        $historicalEnd = '2024-01-01 11:00:00';
        $corruptStart = '2026-12-28 07:38:12';
        foreach ([$user, $other] as $owner) {
            $key = (string) Str::uuid();
            FocusHistory::record($owner, $key, 1800, CarbonImmutable::parse($historicalEnd, 'UTC')->timestamp);
            DB::table('focus_sessions')->where('session_key', $key)->update([
                'context_note' => '[Chunked demo] Recorded study session',
                'started_at' => $corruptStart, 'created_at' => $historicalStart,
                'updated_at' => $historicalEnd, 'counted_at' => $historicalEnd,
            ]);
        }
        FocusHistory::record($user, (string) Str::uuid(), 600, CarbonImmutable::parse('2026-12-28T12:00:00+03:00')->timestamp);
        $this->actingAs($user)->getJson('/api/insights?days=7')->assertOk()
            ->assertJsonPath('current.focus_seconds', 600)->assertJsonPath('current.focus_sessions', 1);

        \Illuminate\Support\Facades\Storage::fake('local');
        $this->artisan('focus:repair-demo-starts', ['email' => $user->email])->assertSuccessful();
        $this->assertDatabaseHas('focus_sessions', ['user_id' => $user->id, 'started_at' => $corruptStart]);
        $this->artisan('focus:repair-demo-starts', ['email' => $user->email, '--apply' => true])->assertSuccessful();
        $this->assertDatabaseHas('focus_sessions', ['user_id' => $user->id, 'started_at' => $historicalStart]);
        $this->assertDatabaseHas('focus_sessions', ['user_id' => $other->id, 'started_at' => $corruptStart]);
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        $files = $disk->allFiles('focus-repair');
        $this->assertCount(1, $files);
        $this->assertStringContainsString($corruptStart, $disk->get($files[0]));
        $this->artisan('focus:repair-demo-starts', ['email' => $user->email, '--apply' => true])->assertSuccessful();
        $this->assertCount(1, $disk->allFiles('focus-repair'));
        $this->getJson('/api/insights?days=7')->assertOk()->assertJsonPath('current.focus_seconds', 600);
    }

}