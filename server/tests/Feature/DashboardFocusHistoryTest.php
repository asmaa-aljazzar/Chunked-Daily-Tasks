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
}
