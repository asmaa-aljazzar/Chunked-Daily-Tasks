<?php

namespace Tests\Feature;

use App\Models\Reflection;
use App\Models\User;
use App\Support\ActivityDays;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
use Tests\Support\CreatesStudyHost;

class TaskSuggestionContextTest extends TestCase
{
    use RefreshDatabase, CreatesStudyHost;

    public function test_task_suggestions_include_explicit_energy_and_active_chunk_context(): void
    {
        config(['services.gemini.key' => 'test-key', 'services.gemini.model' => 'test-model']);
        Http::preventStrayRequests();
        $user = User::factory()->create(['role' => 'user']);
        $rhythm = $user->dayStructures()->create(['name' => 'Weekday', 'type' => 'custom']);
        $chunk = $rhythm->chunks()->create([
            'name' => 'Evening routine',
            'start_time' => '20:00',
            'end_time' => '21:00',
        ]);
        $user->activeDayStructure()->associate($rhythm)->save();
        $today = ActivityDays::today($user)->toDateString();
        $reflection = new Reflection();
        $reflection->forceFill(['from_date' => $today, 'to_date' => $today, 'energy' => 'low', 'note' => '']);
        $user->reflections()->save($reflection);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => json_encode([
                'summary' => 'Start with a short evening routine.',
                'chunk_id' => $chunk->id,
                'chunk_reason' => 'The evening routine matches this task.',
                'priority' => 'medium',
                'priority_reason' => 'No urgent deadline was provided.',
                'workload_level' => 'balanced',
                'workload_advice' => 'The day looks manageable.',
                'best_time' => 'Evening routine',
                'time_reason' => 'The task fits the evening chunk.',
                'time_evidence' => 'limited',
                'next_steps' => ['Prepare clothes'],
                'estimated_minutes' => 20,
                'estimate_reason' => 'A short routine with one preparation step.',
                'next_step_minutes' => [5],
            ])]]]]],
        ])]);

        $this->actingAs($user)->postJson('/api/tasks/suggestions', [
            'title' => 'Prepare for bed',
            'planned_date' => $today,
            'chunk_id' => $chunk->id,
            'priority' => 'medium',
        ])->assertOk()->assertJsonPath('suggestion.chunk_id', $chunk->id)->assertJsonPath('suggestion.estimated_minutes', 20)->assertJsonPath('suggestion.next_step_minutes.0', 5);

        Http::assertSent(function ($request) use ($today, $chunk) {
            $context = json_decode($request['contents'][0]['parts'][0]['text'], true);

            return $context['task']['planned_date'] === $today
                && $context['chunks'][0]['name'] === $chunk->name
                && $context['energy_history']['today'] === 'low'
                && $context['energy_history']['check_in_days'] === 1
                && $context['effort_history']['sampled_focus_sessions'] === 0
                && !array_key_exists('authorized_reflection_notes', $context);
        });
    }

    public function test_task_suggestions_include_only_recent_permitted_notebook_excerpts_automatically(): void
    {
        config(['services.gemini.key' => 'test-key', 'services.gemini.model' => 'test-model']);
        Http::preventStrayRequests();
        $free = User::factory()->create(['role' => 'user']);
        $host = $this->paidHost();
        $today = ActivityDays::today($host);
        $draft = ['title' => 'Study', 'planned_date' => $today->toDateString(), 'priority' => 'medium'];
        $this->actingAs($free)->postJson('/api/tasks/suggestions', [...$draft, 'include_journal' => true])->assertForbidden();
        $page = ['title' => 'Reflection', 'font' => 'print', 'ink' => 'theme'];
        foreach ([[$host, 'Allowed recent note', $today, true], [$host, 'Private note', $today, false], [$host, 'Old note', $today->subDays(20), true], [$free, 'Someone else secret', $today, true]] as [$owner, $note, $date, $allowed]) {
            $this->actingAs($owner)->postJson('/api/reflections/pages', [...$page, 'written_on' => $date->toDateString(), 'ai_allowed' => $allowed, 'content' => [['type' => 'text', 'text' => $note]]])->assertOk();
        }
        $legacy = new Reflection();
        $legacy->forceFill(['note' => 'Legacy unconsented note', 'from_date' => $today->toDateString(), 'to_date' => $today->toDateString()]);
        $host->reflections()->save($legacy);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => '{}']]]]]])]);
        // Inspect what reaches the provider, not the deliberately empty model result.
        $this->actingAs($host)->postJson('/api/tasks/suggestions', $draft);
        $this->postJson('/api/tasks/suggestions', [...$draft, 'include_journal' => false]);
        $this->patchJson('/api/reflections/ai-mode', ['mode' => 'private'])->assertOk();
        $this->postJson('/api/tasks/suggestions', $draft);
        $this->postJson('/api/tasks/suggestions', [...$draft, 'include_journal' => true]);
        $this->actingAs($free)->postJson('/api/tasks/suggestions', $draft);
        $contexts = Http::recorded()->map(fn ($pair) => json_decode($pair[0]['contents'][0]['parts'][0]['text'], true))->values();
        $this->assertCount(5, $contexts);
        $this->assertSame(['Allowed recent note'], array_column($contexts[0]['authorized_reflection_notes'], 'preview'));
        foreach ($contexts->slice(1) as $context) $this->assertArrayNotHasKey('authorized_reflection_notes', $context);
    }

    public function test_task_estimates_are_optional_editable_and_owned(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $draft = ['title' => 'Study', 'planned_date' => ActivityDays::today($user)->toDateString()];
        $id = $this->actingAs($user)->postJson('/api/tasks', [...$draft, 'estimated_minutes' => 35])->assertCreated()->assertJsonPath('estimated_minutes', 35)->json('id');
        $this->patchJson('/api/tasks/'.$id, ['priority' => 'high'])->assertOk()->assertJsonPath('estimated_minutes', 35);
        $this->patchJson('/api/tasks/'.$id, ['estimated_minutes' => 1441])->assertUnprocessable();
        $this->patchJson('/api/tasks/'.$id, ['estimated_minutes' => 45])->assertOk()->assertJsonPath('estimated_minutes', 45);
        $this->patchJson('/api/tasks/'.$id, ['estimated_minutes' => null])->assertOk()->assertJsonPath('estimated_minutes', null);
        $this->actingAs(User::factory()->create(['role' => 'user']))->patchJson('/api/tasks/'.$id, ['estimated_minutes' => 10])->assertNotFound();
    }
}
