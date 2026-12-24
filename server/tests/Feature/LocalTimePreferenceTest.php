<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class LocalTimePreferenceTest extends TestCase
{
    use RefreshDatabase;

    private string $endpoint = '/api/user/settings/local-times';
    private array $location = ['city' => 'Amman', 'country' => 'Jordan', 'method' => 23];

    public function test_preferences_require_a_verified_signed_in_account(): void
    {
        $this->getJson($this->endpoint)->assertUnauthorized();
        $this->patchJson($this->endpoint, ['local_times' => $this->location])->assertUnauthorized();
        $this->actingAs(User::factory()->unverified()->create(['role' => 'user']))->getJson($this->endpoint)->assertStatus(409);
    }

    public function test_optional_onboarding_can_be_skipped_once_without_setting_a_location(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->getJson($this->endpoint)->assertOk()->assertExactJson(['location' => null, 'needs_onboarding' => true]);
        $this->patchJson($this->endpoint, ['finish_onboarding' => true])->assertOk()->assertExactJson(['location' => null, 'needs_onboarding' => false]);
        $this->actingAs($user->fresh())->getJson($this->endpoint)->assertOk()->assertJsonPath('needs_onboarding', false);
    }

    public function test_location_is_saved_to_the_account_and_never_requested_again(): void
    {
        Http::preventStrayRequests();
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->patchJson($this->endpoint, ['local_times' => $this->location])->assertOk()
            ->assertJsonPath('location.city', 'Amman')->assertJsonPath('location.method', 23)->assertJsonPath('needs_onboarding', false);
        $this->actingAs($user->fresh())->getJson($this->endpoint)->assertOk()->assertJsonPath('location.country', 'Jordan')->assertJsonPath('needs_onboarding', false);
        $this->actingAs(User::factory()->create(['role' => 'user']))->getJson($this->endpoint)->assertOk()->assertJsonPath('location', null);
        Http::assertNothingSent();
    }

    public function test_location_requires_complete_valid_fields(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $this->patchJson($this->endpoint, [])->assertUnprocessable();
        $this->patchJson($this->endpoint, ['local_times' => ['city' => 'Amman']])->assertUnprocessable();
        $this->patchJson($this->endpoint, ['local_times' => [...$this->location, 'method' => 999]])->assertUnprocessable();
        $this->patchJson($this->endpoint, ['local_times' => [...$this->location, 'include_duha' => true]])->assertUnprocessable();
    }

    public function test_migration_preserves_an_existing_rhythm_location_without_changing_other_settings(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $settings = $user->settings()->firstOrCreate([]);
        $settings->forceFill(['navigation_position' => 'top'])->save();
        $user->dayStructures()->create(['type' => 'prayer', 'name' => 'Prayer', 'local_times' => [...$this->location, 'include_duha' => true]]);
        $migration = require database_path('migrations/2026_12_24_150000_add_local_time_preferences.php');
        $migration->down();
        $migration->up();
        $this->actingAs($user->fresh())->getJson($this->endpoint)->assertOk()
            ->assertExactJson(['location' => $this->location, 'needs_onboarding' => false]);
        $this->assertSame('top', $settings->fresh()->navigation_position);
    }

    public function test_automatic_rhythm_reuses_saved_location_and_updates_after_settings_change(): void
    {
        Http::fake(['api.aladhan.com/*' => Http::response(['data' => [
            'timings' => ['Fajr' => '05:30', 'Sunrise' => '07:00', 'Dhuhr' => '12:30', 'Asr' => '15:15', 'Maghrib' => '17:30', 'Isha' => '19:00'],
            'meta' => ['timezone' => 'Asia/Amman'],
        ]])]);
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->patchJson($this->endpoint, ['local_times' => $this->location])->assertOk();
        $choice = ['template_key' => 'prayer', 'use_local_times' => true, 'include_duha' => true];
        $version = $this->postJson('/api/day-structures/switch/preview', $choice)->assertOk()->assertJsonCount(6, 'chunks')->json('version');
        $id = $this->postJson('/api/day-structures/switch', [...$choice, 'version' => $version, 'placements' => []])->assertOk()
            ->assertJsonPath('rhythm.local_times.city', 'Amman')->json('rhythm.chunks.0.id');
        $this->patchJson($this->endpoint, ['local_times' => [...$this->location, 'city' => 'Irbid']])->assertOk();
        $this->actingAs($user->fresh())->getJson('/api/day-structures')->assertOk()
            ->assertJsonPath('active_day_structure.local_times.city', 'Irbid')
            ->assertJsonPath('active_day_structure.chunks.0.id', $id);
        Http::assertSent(fn ($request) => $request['city'] === 'Irbid');
    }

    public function test_automatic_rhythm_requires_location_and_stale_switch_previews_are_rejected(): void
    {
        Http::fake(['api.aladhan.com/*' => Http::response(['data' => [
            'timings' => ['Fajr' => '05:30', 'Sunrise' => '07:00', 'Dhuhr' => '12:30', 'Asr' => '15:15', 'Maghrib' => '17:30', 'Isha' => '19:00'],
            'meta' => ['timezone' => 'Asia/Amman'],
        ]])]);
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user);
        $choice = ['template_key' => 'time_of_day', 'use_local_times' => true];
        $this->postJson('/api/day-structures/switch/preview', $choice)->assertUnprocessable();
        $this->patchJson($this->endpoint, ['local_times' => $this->location])->assertOk();
        $this->actingAs($user->fresh());
        $version = $this->postJson('/api/day-structures/switch/preview', $choice)->assertOk()->json('version');
        $this->patchJson($this->endpoint, ['local_times' => [...$this->location, 'city' => 'Irbid']])->assertOk();
        $this->actingAs($user->fresh())->postJson('/api/day-structures/switch', [...$choice, 'version' => $version, 'placements' => []])->assertConflict();
        $this->assertSame(0, $user->dayStructures()->count());
    }
}
