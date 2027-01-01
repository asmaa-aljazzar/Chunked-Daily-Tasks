<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
use Tests\Concerns\HasPremiumRhythmAccess;

class RhythmSwitchTest extends TestCase
{
    use RefreshDatabase, HasPremiumRhythmAccess;

    public function test_switching_to_a_saved_rhythm_after_deleting_the_active_rhythm(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $old = $user->dayStructures()->create(['name' => 'Old', 'type' => 'custom']);
        $oldChunk = $old->chunks()->create(['name' => 'Morning']);
        $user->activeDayStructure()->associate($old)->save();
        $task = $user->tasks()->create(['title' => 'Read', 'chunk_id' => $oldChunk->id]);
        $next = $user->dayStructures()->create(['name' => 'New', 'type' => 'custom']);
        $next->chunks()->create(['name' => 'Evening']);

        $this->actingAs($user)->deleteJson("/api/day-structures/{$old->id}")->assertNoContent();
        $this->assertNull($user->refresh()->active_day_structure_id);
        $choice = ['id' => $next->id];
        $version = $this->postJson('/api/day-structures/switch/preview', $choice)->assertOk()
            ->assertJsonCount(0, 'tasks')->json('version');
        $this->postJson('/api/day-structures/switch', [...$choice, 'version' => $version, 'placements' => []])
            ->assertOk()->assertJsonPath('rhythm.id', $next->id);
        $this->assertNull($task->fresh()->chunk_id);
    }

    public function test_switch_requires_a_valid_destination_for_every_unfinished_task(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $other = User::factory()->create(['role' => 'user']);
        $old = $user->dayStructures()->create(['name' => 'Old', 'type' => 'custom']);
        $oldChunk = $old->chunks()->create(['name' => 'Morning']);
        $user->activeDayStructure()->associate($old)->save();
        $next = $user->dayStructures()->create(['name' => 'New', 'type' => 'custom']);
        $nextChunk = $next->chunks()->create(['name' => 'Evening']);
        $task = $user->tasks()->create(['title' => 'Read', 'planned_date' => '2026-12-12', 'chunk_id' => $oldChunk->id, 'pinned' => true]);
        $done = $user->tasks()->create(['title' => 'Read yesterday', 'planned_date' => '2026-12-11', 'chunk_id' => $oldChunk->id, 'completed_at' => now()]);
        $foreign = $other->dayStructures()->create(['name' => 'Other', 'type' => 'custom']);
        $choice = ['id' => $next->id];
        $this->actingAs($user)->postJson('/api/day-structures/switch/preview', ['id' => $foreign->id])->assertNotFound();
        $preview = $this->postJson('/api/day-structures/switch/preview', $choice)->assertOk()
            ->assertJsonCount(1, 'tasks')->assertJsonPath('tasks.0.id', $task->id)->json();

        $plan = [...$choice, 'version' => $preview['version']];
        $this->postJson('/api/day-structures/switch', [...$plan, 'placements' => []])->assertConflict();
        $this->postJson('/api/day-structures/switch', [...$plan, 'placements' => [['task_id' => $task->id, 'chunk_id' => null]]])->assertUnprocessable();
        $this->assertSame($old->id, $user->fresh()->active_day_structure_id);
        $this->assertSame($oldChunk->id, $task->fresh()->chunk_id);

        $this->postJson('/api/day-structures/switch', [...$plan, 'placements' => [['task_id' => $task->id, 'chunk_id' => 1]]])
            ->assertOk()->assertJsonPath('rhythm.id', $next->id)->assertJsonPath('tasks.0.chunk_id', $nextChunk->id);
        $this->assertSame($next->id, $user->fresh()->active_day_structure_id);
        $this->assertSame('2026-12-12', $task->fresh()->planned_date->toDateString());
        $this->assertTrue($task->fresh()->pinned);
        $this->assertSame($oldChunk->id, $done->fresh()->chunk_id);
    }

    public function test_ai_preview_uses_only_shared_reflection_context_and_does_not_move_tasks(): void
    {
        config(['services.gemini.key' => 'test', 'services.gemini.model' => 'test']);
        $user = $this->withPremiumRhythms(User::factory()->create(['role' => 'user']));
        $old = $user->dayStructures()->create(['name' => 'Old', 'type' => 'custom']);
        $chunk = $old->chunks()->create(['name' => 'Morning']);
        $user->activeDayStructure()->associate($old)->save();
        $task = $user->tasks()->create(['title' => 'Read', 'planned_date' => '2026-12-12', 'chunk_id' => $chunk->id]);
        $this->actingAs($user);
        foreach ([false, true] as $shared) {
            $this->postJson('/api/reflections/pages', [
                'title' => '', 'font' => 'handwriting', 'ink' => 'theme', 'ai_allowed' => $shared,
                'content' => [['type' => 'text', 'text' => $shared ? 'Shared reading preference' : 'Private note']],
            ])->assertOk();
        }
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => json_encode([
                'placements' => [['task_id' => $task->id, 'chunk_id' => 1]],
            ])]]]]],
        ])]);
        $choice = ['name' => 'New', 'chunks' => [['name' => 'Reading']]];
        $version = $this->postJson('/api/day-structures/switch/preview', $choice)->assertOk()->json('version');
        $this->postJson('/api/day-structures/switch/suggest', [...$choice, 'version' => $version, 'task_ids' => [$task->id]])
            ->assertOk()->assertJsonPath('placements.0.chunk_id', 1);
        Http::assertSent(fn ($request) =>
            str_contains($request['contents'][0]['parts'][0]['text'], 'Shared reading preference') &&
            !str_contains($request['contents'][0]['parts'][0]['text'], 'Private note'));
        $this->assertSame($chunk->id, $task->fresh()->chunk_id);
        $this->assertSame($old->id, $user->fresh()->active_day_structure_id);
        $this->postJson('/api/day-structures/switch', [...$choice, 'version' => $version, 'placements' => [['task_id' => $task->id, 'chunk_id' => 1]]])
            ->assertOk()->assertJsonPath('rhythm.chunks.0.name', 'Reading')
            ->assertJsonPath('tasks.0.chunk_name_snapshot', 'Reading');
    }
}
