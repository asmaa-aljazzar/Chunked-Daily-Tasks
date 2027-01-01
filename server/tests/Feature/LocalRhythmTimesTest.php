<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
use Tests\Concerns\HasPremiumRhythmAccess;

class LocalRhythmTimesTest extends TestCase
{
    use RefreshDatabase, HasPremiumRhythmAccess;

    private array $location = ['city' => 'Amman', 'country' => 'Jordan', 'method' => 3];

    private function fakeTimes(): void
    {
        Http::fake(['api.aladhan.com/*' => Http::response(['data' => [
            'timings' => ['Fajr' => '05:30', 'Sunrise' => '07:00', 'Dhuhr' => '12:30', 'Asr' => '15:15', 'Maghrib' => '17:30', 'Isha' => '19:00'],
            'meta' => ['timezone' => 'Asia/Amman'],
        ]])]);
    }

    public function test_preview_requires_authentication_and_rejects_unrelated_rhythms(): void
    {
        Http::preventStrayRequests();
        $this->postJson('/api/day-structures/local-times')->assertUnauthorized();
        $this->actingAs(User::factory()->create(['role' => 'user']))
            ->postJson('/api/day-structures/local-times', ['type' => 'school', 'local_times' => $this->location])
            ->assertUnprocessable();
        Http::assertNothingSent();
    }

    public function test_location_dropdowns_load_sorted_countries_then_cities_and_cache_results(): void
    {
        Http::fake([
            'countriesnow.space/api/v0.1/countries/positions' => Http::response(['error' => false, 'data' => [['name' => 'Jordan'], ['name' => 'Egypt']]]),
            'countriesnow.space/api/v0.1/countries/cities' => Http::response(['error' => false, 'data' => ['Zarqa', 'Amman', 'Amman']]),
        ]);
        $this->getJson('/api/day-structures/locations')->assertUnauthorized();
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $this->getJson('/api/day-structures/locations')->assertOk()->assertExactJson(['options' => ['Egypt', 'Jordan']]);
        $this->getJson('/api/day-structures/locations?country=Jordan')->assertOk()->assertExactJson(['options' => ['Amman', 'Zarqa']]);
        $this->getJson('/api/day-structures/locations?country=Jordan')->assertOk();
        Http::assertSentCount(2);
        Http::assertSent(fn ($request) => $request->method() === 'POST' && $request['country'] === 'Jordan');
    }

    public function test_location_lookup_failure_returns_a_retryable_error(): void
    {
        Http::fake(['countriesnow.space/*' => Http::response([], 503)]);
        $this->actingAs(User::factory()->create(['role' => 'user']))->getJson('/api/day-structures/locations')
            ->assertUnprocessable()->assertJsonValidationErrors('country');
    }

    public function test_duha_is_optional_and_creates_a_persistent_sixth_period(): void
    {
        $this->fakeTimes();
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $location = [...$this->location, 'include_duha' => true];
        $this->postJson('/api/day-structures/local-times', ['type' => 'prayer', 'local_times' => $location])->assertOk()
            ->assertJsonCount(6, 'chunks')->assertJsonPath('chunks.0.end_time', '07:20')
            ->assertJsonPath('chunks.1.name', 'Duha')->assertJsonPath('chunks.1.start_time', '07:20')
            ->assertJsonPath('chunks.1.end_time', '12:30');
        $this->postJson('/api/day-structures/local-times', ['type' => 'prayer', 'local_times' => $this->location])->assertOk()->assertJsonCount(5, 'chunks');
        $choice = ['template_key' => 'prayer', 'local_times' => $location];
        $version = $this->postJson('/api/day-structures/switch/preview', $choice)->assertOk()->assertJsonCount(6, 'chunks')->json('version');
        $this->postJson('/api/day-structures/switch', [...$choice, 'version' => $version, 'placements' => []])
            ->assertOk()->assertJsonCount(6, 'rhythm.chunks')->assertJsonPath('rhythm.chunks.1.name', 'Duha');
        Http::assertSentCount(1);
    }

    public function test_gentle_day_preview_uses_sunrise_noon_and_sunset_and_caches_by_date(): void
    {
        $this->fakeTimes();
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $input = ['type' => 'time_of_day', 'local_times' => $this->location, 'date' => '2026-12-24'];
        $this->postJson('/api/day-structures/local-times', $input)->assertOk()
            ->assertJsonPath('chunks.0.start_time', '07:00')->assertJsonPath('chunks.0.end_time', '12:30')
            ->assertJsonPath('chunks.1.end_time', '17:30')->assertJsonPath('chunks.2.end_time', '07:00');
        $this->postJson('/api/day-structures/local-times', $input)->assertOk();
        Http::assertSentCount(1);
        $this->postJson('/api/day-structures/local-times', [...$input, 'date' => '2026-12-25'])->assertOk();
        Http::assertSentCount(2);
        Http::assertSent(fn ($request) => str_contains($request->url(), '25-12-2026'));
    }

    public function test_switch_saves_location_and_resolves_daily_times_without_changing_chunk_ids(): void
    {
        $this->fakeTimes();
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user);
        $choice = ['template_key' => 'prayer', 'local_times' => $this->location];
        $version = $this->postJson('/api/day-structures/switch/preview', $choice)->assertOk()->json('version');
        $rhythm = $this->postJson('/api/day-structures/switch', [...$choice, 'version' => $version, 'placements' => []])
            ->assertOk()->assertJsonPath('rhythm.local_times.city', 'Amman')
            ->assertJsonPath('rhythm.chunks.0.start_time', '05:30')
            ->assertJsonPath('rhythm.chunks.4.end_time', '05:30')->json('rhythm');
        $user->refresh();
        $this->getJson('/api/day-structures?date=2026-12-25')->assertOk()
            ->assertJsonPath('active_day_structure.timing_date', '2026-12-25')
            ->assertJsonPath('active_day_structure.chunks.0.id', $rhythm['chunks'][0]['id']);
        $this->assertDatabaseHas('chunks', ['id' => $rhythm['chunks'][0]['id'], 'start_time' => null]);
    }

    public function test_unavailable_api_does_not_block_tasks_or_invent_times(): void
    {
        Http::fake(['api.aladhan.com/*' => Http::response([], 503)]);
        $user = User::factory()->create(['role' => 'user']);
        $rhythm = $user->dayStructures()->create(['name' => 'Prayer', 'type' => 'prayer', 'local_times' => $this->location]);
        $rhythm->chunks()->create(['name' => 'Fajr']);
        $user->activeDayStructure()->associate($rhythm)->save();
        $this->actingAs($user)->getJson('/api/day-structures')->assertOk()
            ->assertJsonPath('active_day_structure.chunks.0.start_time', null)
            ->assertJsonPath('active_day_structure.timing_error', 'Local times are unavailable. Your tasks are still available; retry by reloading the day.');
        $this->postJson('/api/day-structures/local-times', ['type' => 'prayer', 'local_times' => $this->location])->assertUnprocessable();
    }

    public function test_manual_edit_disables_automatic_times(): void
    {
        Http::preventStrayRequests();
        $user = $this->withPremiumRhythms(User::factory()->create(['role' => 'user']));
        $rhythm = $user->dayStructures()->create(['name' => 'Gentle', 'type' => 'time_of_day', 'local_times' => $this->location]);
        $chunk = $rhythm->chunks()->create(['name' => 'Morning']);
        $this->actingAs($user)->patchJson("/api/day-structures/{$rhythm->id}/chunks", ['chunks' => [
            ['id' => $chunk->id, 'name' => 'Morning', 'start_time' => '08:00', 'end_time' => '12:00'],
        ]])->assertOk()->assertJsonPath('day_structure.local_times', null);
        $this->assertNull($rhythm->fresh()->local_times);
        Http::assertNothingSent();
    }

    public function test_saved_untimed_prayer_uses_account_location_and_preserves_chunk_ids(): void
    {
        $this->fakeTimes();
        $user = User::factory()->create(['role' => 'user']);
        $user->settings()->firstOrCreate([])->forceFill(['local_time_location' => $this->location])->save();
        $rhythm = $user->dayStructures()->create(['name' => 'Prayer periods', 'type' => 'prayer']);
        foreach (['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as $index => $name) {
            $rhythm->chunks()->create(['name' => $name, 'sort_order' => $index + 1]);
        }
        $user->activeDayStructure()->associate($rhythm)->save();
        $first = $rhythm->chunks()->orderBy('sort_order')->first();
        $this->actingAs($user)->getJson('/api/user/onboarding')->assertOk()->assertJsonPath('active_rhythm.id', $rhythm->id);
        $this->getJson('/api/day-structures')->assertOk()
            ->assertJsonPath('active_day_structure.local_times.city', 'Amman')
            ->assertJsonPath('active_day_structure.chunks.0.id', $first->id)
            ->assertJsonPath('active_day_structure.chunks.0.start_time', '05:30')
            ->assertJsonPath('day_rhythm.chunks.0.start_time', '05:30');
        $this->assertNull($first->fresh()->start_time);
        $first->update(['start_time' => '06:00', 'end_time' => '07:30']);
        $this->getJson('/api/day-structures/active')->assertOk()
            ->assertJsonPath('active_day_structure.chunks.0.start_time', '06:00')
            ->assertJsonPath('active_day_structure.local_times', null);
    }
    public function test_invalid_times_are_not_used_and_cannot_create_a_rhythm(): void
    {
        Http::fake(['api.aladhan.com/*' => Http::response(['data' => ['timings' => ['Fajr' => '-----'], 'meta' => ['timezone' => 'Asia/Amman']]])]);
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->postJson('/api/day-structures/switch/preview', ['template_key' => 'prayer', 'local_times' => $this->location])->assertUnprocessable();
        $this->assertSame(0, $user->dayStructures()->count());
    }
}
