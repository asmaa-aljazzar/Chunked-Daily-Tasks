<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\FocusHistory;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class DashboardFocusHistoryTest extends TestCase
{
    use RefreshDatabase;

    private function user(): User
    {
        $user = User::factory()->create(['role' => 'user']);
        $user->settings()->firstOrNew()->forceFill(['timezone' => 'Asia/Amman'])->save();
        return $user;
    }

    public function test_daily_chart_is_owned_zero_filled_and_includes_the_previous_year(): void
    {
        $this->travelTo(CarbonImmutable::parse('2027-01-02T12:00:00+03:00'));
        $user = $this->user();
        $other = $this->user();
        foreach ([['2026-12-27T15:00:00+03:00', 300], ['2026-12-30T15:00:00+03:00', 60], ['2027-01-02T10:00:00+03:00', 900]] as [$date, $seconds]) {
            FocusHistory::record($user, (string) Str::uuid(), $seconds, CarbonImmutable::parse($date)->timestamp);
        }
        FocusHistory::record($other, (string) Str::uuid(), 7200, now()->timestamp);

        $this->actingAs($user)->getJson('/api/focus-history?daily=1')->assertOk()
            ->assertJsonPath('week', 960)->assertJsonPath('month', 900)->assertJsonPath('year', 900)
            ->assertJsonPath('today', '2027-01-02')->assertJsonPath('timezone', 'Asia/Amman')
            ->assertJsonCount(7, 'daily')->assertJsonPath('daily.0.date', '2026-12-27')
            ->assertJsonPath('daily.0.seconds', 300)->assertJsonPath('daily.1.seconds', 0)
            ->assertJsonPath('daily.6.date', '2027-01-02')->assertJsonPath('daily.6.seconds', 900);
    }

    public function test_chart_uses_the_saved_timezone_at_midnight(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-27T22:30:00Z'));
        $user = $this->user();
        FocusHistory::record($user, (string) Str::uuid(), 60, now()->timestamp);
        $this->actingAs($user)->getJson('/api/focus-history?daily=1')->assertOk()
            ->assertJsonPath('today', '2026-12-28')->assertJsonPath('daily.6.date', '2026-12-28')
            ->assertJsonPath('daily.6.seconds', 60);
    }

    public function test_legacy_totals_and_empty_chart_remain_usable(): void
    {
        $this->actingAs($this->user())->getJson('/api/focus-history')->assertOk()
            ->assertExactJson(['week' => 0, 'month' => 0, 'year' => 0]);
        $daily = $this->getJson('/api/focus-history?daily=1')->assertOk()->assertJsonCount(7, 'daily')->json('daily');
        $this->assertSame(0, array_sum(array_column($daily, 'seconds')));
    }

    public function test_history_requires_authentication_and_valid_options(): void
    {
        $this->getJson('/api/focus-history?daily=1')->assertUnauthorized();
        $this->actingAs($this->user())->getJson('/api/focus-history?daily=invalid')->assertUnprocessable();
    }

    public function test_overview_year_range_starts_when_the_account_joined_even_without_sessions(): void
    {
        $this->travelTo(CarbonImmutable::parse('2027-03-15T12:00:00+03:00'));
        $user = $this->user();
        $user->forceFill(['created_at' => CarbonImmutable::parse('2025-08-15T12:00:00Z')])->save();

        $this->actingAs($user)->getJson('/api/focus-history?period=week')
            ->assertOk()->assertJsonPath('first_year', 2025);
        $this->getJson('/api/focus-history?period=year&year=2025')
            ->assertOk()->assertJsonPath('total_seconds', 0);
        $this->getJson('/api/focus-history?period=year&year=2024')->assertUnprocessable();

        FocusHistory::record($user, (string) Str::uuid(), 600, now()->timestamp);
        $this->getJson('/api/focus-history?period=year&year=2027')
            ->assertOk()->assertJsonPath('first_year', 2025)->assertJsonPath('total_seconds', 600);
    }

    public function test_join_year_respects_the_saved_timezone(): void
    {
        $this->travelTo(CarbonImmutable::parse('2027-03-15T12:00:00+03:00'));
        $user = $this->user();
        $user->forceFill(['created_at' => CarbonImmutable::parse('2025-12-31T22:30:00Z')])->save();

        $this->actingAs($user)->getJson('/api/focus-history?period=week')
            ->assertOk()->assertJsonPath('first_year', 2026);
    }

    public function test_overview_periods_return_actual_owned_recorded_time_and_zero_buckets(): void
    {
        $this->travelTo(CarbonImmutable::parse('2027-03-15T12:00:00+03:00'));
        $user = $this->user();
        $user->forceFill(['created_at' => CarbonImmutable::parse('2024-01-01')])->save();
        $other = $this->user();
        foreach ([['2024-02-29T10:00:00+03:00', 600], ['2026-01-12T10:00:00+03:00', 3600], ['2026-01-12T14:00:00+03:00', 1200], ['2026-12-28T15:00:00+03:00', 1800], ['2027-03-12T10:00:00+03:00', 900]] as [$date, $seconds]) {
            FocusHistory::record($user, (string) Str::uuid(), $seconds, CarbonImmutable::parse($date)->timestamp);
        }
        FocusHistory::record($other, (string) Str::uuid(), 7200, CarbonImmutable::parse('2026-01-12T10:00:00+03:00')->timestamp);
        $this->actingAs($user)->getJson('/api/focus-history?period=month&year=2026&month=1')
            ->assertOk()->assertJsonCount(31, 'series')->assertJsonPath('series.0.date', '2026-01-01')
            ->assertJsonPath('series.0.seconds', 0)->assertJsonPath('series.11.seconds', 4800)
            ->assertJsonPath('total_seconds', 4800)->assertJsonPath('active_days', 1)
            ->assertJsonPath('average_seconds', 4800)->assertJsonPath('best_day.date', '2026-01-12')
            ->assertJsonPath('first_year', 2024);
        $this->getJson('/api/focus-history?period=month&year=2024&month=2')->assertOk()
            ->assertJsonCount(29, 'series')->assertJsonPath('series.28.seconds', 600);
        $this->getJson('/api/focus-history?period=year&year=2026')->assertOk()
            ->assertJsonCount(12, 'series')->assertJsonPath('series.0.seconds', 4800)
            ->assertJsonPath('series.11.seconds', 1800)->assertJsonPath('total_seconds', 6600)
            ->assertJsonPath('active_days', 2)->assertJsonPath('average_seconds', 3300);
        $this->getJson('/api/focus-history?period=week')->assertOk()
            ->assertJsonCount(7, 'series')->assertJsonPath('series.0.date', '2027-03-09')
            ->assertJsonPath('series.3.seconds', 900)->assertJsonPath('total_seconds', 900);
        $this->getJson('/api/focus-history?period=month&year=2027&month=4')->assertUnprocessable();
        $this->getJson('/api/focus-history?period=year&year=2028')->assertUnprocessable();
        $this->getJson('/api/focus-history?period=bad')->assertUnprocessable();
    }

}
