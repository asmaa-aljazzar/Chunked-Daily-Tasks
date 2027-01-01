<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
use Tests\Concerns\HasPremiumRhythmAccess;

class ChunkSuggestionTest extends TestCase
{
    use RefreshDatabase, HasPremiumRhythmAccess;

    private function setupRhythm(): array
    {
        $user = $this->withPremiumRhythms(User::factory()->create(['role' => 'user']));
        $rhythm = $user->dayStructures()->create(['name' => 'My school day', 'type' => 'custom']);
        $rhythm->chunks()->create(['name' => 'Morning', 'start_time' => '08:00', 'end_time' => '10:00']);
        $this->actingAs($user);
        config(['services.gemini.key' => 'test-key', 'services.gemini.model' => 'test-model', 'services.gemini.daily_limit' => 5]);
        Http::preventStrayRequests();
        return [$user, $rhythm, "/api/day-structures/$rhythm->id/chunks/suggestions"];
    }

    private function input(): array
    {
        return ['paragraph' => 'I attend classes after breakfast, study in the afternoon and exercise in the evening.',
            'chunks' => [['name' => 'Morning', 'start_time' => '08:00', 'end_time' => '10:00']]];
    }

    private function idea(string $name, ?string $start = null, ?string $end = null): array
    {
        return ['name' => $name, 'start_time' => $start, 'end_time' => $end, 'reason' => 'Based on your description.'];
    }

    private function fake(array $ideas): void
    {
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => json_encode(['suggestions' => $ideas])]]]]],
        ])]);
    }

    public function test_suggestions_require_authentication_and_owned_rhythm(): void
    {
        $this->postJson('/api/day-structures/1/chunks/suggestions', [])->assertUnauthorized();
        [$user, $rhythm, $url] = $this->setupRhythm();
        $this->actingAs(User::factory()->create(['role' => 'user']))->postJson($url, $this->input())->assertNotFound();
        Http::assertNothingSent();
    }

    public function test_new_rhythm_suggestions_work_without_an_existing_structure(): void
    {
        $url = '/api/day-structures/suggestions';
        $input = ['paragraph' => 'I have classes from 08:00 to 10:00 and read in the evening.'];
        $this->postJson($url, $input)->assertUnauthorized();
        $user = $this->withPremiumRhythms(User::factory()->create(['role' => 'user']));
        config(['services.gemini.key' => 'test-key', 'services.gemini.model' => 'test-model']);
        Http::preventStrayRequests();
        $this->fake([$this->idea('Classes', '08:00', '10:00'), $this->idea('Reading')]);

        $suggestions = $this->actingAs($user)->postJson($url, $input)
            ->assertOk()->assertJsonPath('usage.used', 1)
            ->assertJsonPath('suggestions.0.name', 'Classes')->json('suggestions');
        $this->assertSame(0, $user->dayStructures()->count());
        $id = $this->postJson('/api/day-structures', ['name' => 'Class day', 'chunks' => $suggestions])
            ->assertCreated()->assertJsonCount(2, 'chunks')->json('id');
        $this->assertEquals($id, $user->fresh()->active_day_structure_id);
    }

    public function test_suggestions_filter_duplicate_names_and_overlapping_ranges_without_saving(): void
    {
        [$user, $rhythm, $url] = $this->setupRhythm();
        $this->fake([
            $this->idea('Study', '09:00', '11:00'), $this->idea('Classes', '10:00', '12:00'),
            $this->idea(' morning '), $this->idea('Evening'), $this->idea('Exercise', '11:00', '13:00'),
        ]);
        $this->postJson($url, $this->input())->assertOk()->assertJsonCount(2, 'suggestions')
            ->assertJsonPath('suggestions.0.name', 'Classes')->assertJsonPath('suggestions.1.name', 'Evening')
            ->assertJsonPath('usage.used', 1);
        $this->assertSame(1, $rhythm->chunks()->count());
        $this->assertSame('Morning', $rhythm->chunks()->first()->name);
    }

    public function test_paragraph_and_unsaved_draft_are_used_as_context(): void
    {
        [$user, $rhythm, $url] = $this->setupRhythm();
        $input = $this->input();
        $input['chunks'][] = ['name' => 'Unsaved draft chunk', 'start_time' => null, 'end_time' => null];
        $this->fake([$this->idea('Evening')]);
        $this->postJson($url, $input)->assertOk();
        Http::assertSent(function ($request) use ($input) {
            $context = json_decode($request['contents'][0]['parts'][0]['text'], true);
            return $context['paragraph'] === $input['paragraph'] && $context['rhythm'] === 'My school day'
                && $context['existing_chunks'][1]['name'] === 'Unsaved draft chunk';
        });
        $this->assertSame(1, $rhythm->chunks()->count());
    }

    public function test_flexible_suggestions_can_replace_a_full_rhythm_without_saving(): void
    {
        [$user, $rhythm, $url] = $this->setupRhythm();
        $input = $this->input();
        foreach (range(2, 30) as $index) {
            $input['chunks'][] = ['name' => "Chunk $index"];
        }
        $this->fake([
            $this->idea('Morning', '09:00', '11:00'),
            $this->idea('Overlapping idea', '10:00', '12:00'),
            $this->idea('Study', '11:00', '12:00'),
        ]);

        $this->postJson($url, [...$input, 'mode' => 'flexible'])
            ->assertOk()->assertJsonCount(2, 'suggestions')
            ->assertJsonPath('suggestions.0.name', 'Morning')
            ->assertJsonPath('suggestions.1.name', 'Study');
        $this->assertSame(1, $rhythm->chunks()->count());
        $this->assertSame('08:00', substr($rhythm->chunks()->first()->start_time, 0, 5));
    }

    public function test_invalid_draft_or_short_paragraph_does_not_consume_requests(): void
    {
        [$user, $rhythm, $url] = $this->setupRhythm();
        $input = $this->input();
        $this->postJson($url, [...$input, 'paragraph' => 'Hi'])->assertUnprocessable();
        $input['chunks'][] = ['name' => 'Overlap', 'start_time' => '09:00', 'end_time' => '11:00'];
        $this->postJson($url, $input)->assertUnprocessable();
        Http::assertNothingSent();
        $this->assertDatabaseCount('ai_daily_usages', 0);
    }

    public function test_chunk_limit_is_enforced_and_invalid_ai_names_are_rejected(): void
    {
        [$user, $rhythm, $url] = $this->setupRhythm();
        $input = $this->input();
        $input['chunks'] = array_map(fn ($index) => ['name' => "Chunk $index"], range(1, 30));
        $this->postJson($url, $input)->assertUnprocessable();
        Http::assertNothingSent();
        $this->fake([$this->idea(str_repeat('x', 61))]);
        $this->postJson($url, $this->input())->assertStatus(502);
    }

    public function test_quota_applies_and_does_not_block_accepting_existing_ideas_locally(): void
    {
        [$user, $rhythm, $url] = $this->setupRhythm();
        config(['services.gemini.premium_daily_limit' => 1]);
        $this->fake([$this->idea('Evening')]);
        $this->postJson($url, $this->input())->assertOk()->assertJsonPath('usage.remaining', 0);
        $this->postJson($url, $this->input())->assertStatus(429);
        Http::assertSentCount(1);
        $this->patchJson("/api/day-structures/$rhythm->id/chunks", ['chunks' => [
            ['id' => $rhythm->chunks()->first()->id, 'name' => 'Morning', 'start_time' => '08:00', 'end_time' => '10:00'],
            ['id' => null, 'name' => 'Evening', 'start_time' => null, 'end_time' => null],
        ]])->assertOk();
        $this->assertSame(2, $rhythm->chunks()->count());
    }
}
