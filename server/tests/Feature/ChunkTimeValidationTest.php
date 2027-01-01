<?php

namespace Tests\Feature;

use App\Models\Habit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use Tests\Concerns\HasPremiumRhythmAccess;

class ChunkTimeValidationTest extends TestCase
{
    use RefreshDatabase, HasPremiumRhythmAccess;

    private function setupRhythm(): array
    {
        $user = $this->withPremiumRhythms(User::factory()->create(['role' => 'user']));
        $this->actingAs($user);
        $rhythm = $user->dayStructures()->create(['name' => 'Weekday', 'type' => 'custom']);
        $chunk = $rhythm->chunks()->create(['name' => 'Morning', 'start_time' => '08:00', 'end_time' => '10:00']);
        return [$rhythm, $chunk];
    }

    public function test_bulk_overlap_is_rejected_without_mutating_or_removing_chunks(): void
    {
        [$rhythm, $first] = $this->setupRhythm();
        $second = $rhythm->chunks()->create(['name' => 'Afternoon']);
        $this->patchJson("/api/day-structures/$rhythm->id/chunks", ['chunks' => [
            ['id' => $first->id, 'name' => 'Changed', 'start_time' => '08:00', 'end_time' => '12:00'],
            ['id' => null, 'name' => 'Exercise', 'start_time' => '11:00', 'end_time' => '13:00'],
        ]])->assertUnprocessable()->assertJsonValidationErrors(['chunks.0.start_time', 'chunks.1.start_time']);
        $this->assertSame('Morning', $first->refresh()->name);
        $this->assertNull($second->refresh()->deleted_at);
        $this->assertSame(2, $rhythm->chunks()->count());
    }

    public function test_bulk_adjacent_and_untimed_chunks_can_be_saved(): void
    {
        [$rhythm, $first] = $this->setupRhythm();
        $this->patchJson("/api/day-structures/$rhythm->id/chunks", ['chunks' => [
            ['id' => $first->id, 'name' => 'Morning', 'start_time' => '08:00', 'end_time' => '10:00'],
            ['id' => null, 'name' => 'Classes', 'start_time' => '10:00', 'end_time' => '12:00'],
            ['id' => null, 'name' => 'Evening', 'start_time' => null, 'end_time' => null],
        ]])->assertOk()->assertJsonCount(3, 'day_structure.chunks');
    }

    public function test_single_create_update_and_partial_update_enforce_overlap(): void
    {
        [$rhythm, $first] = $this->setupRhythm();
        $base = "/api/day-structures/$rhythm->id/chunks";
        $this->postJson($base, ['name' => 'Overlap', 'start_time' => '09:00', 'end_time' => '11:00'])->assertUnprocessable();
        $id = $this->postJson($base, ['name' => 'Classes', 'start_time' => '10:00', 'end_time' => '12:00'])->assertCreated()->json('id');
        $this->patchJson("$base/$id", ['start_time' => '09:00'])->assertUnprocessable();
        $this->patchJson("$base/$first->id", ['name' => 'Renamed'])->assertOk();
        $this->patchJson("$base/$id", ['start_time' => null])->assertUnprocessable()->assertJsonValidationErrors('start_time');
        $this->patchJson("$base/$id", ['start_time' => null, 'end_time' => null])->assertOk();
    }

    public function test_overnight_ranges_are_valid_but_cannot_overlap_morning(): void
    {
        [$rhythm] = $this->setupRhythm();
        $base = "/api/day-structures/$rhythm->id/chunks";
        $this->postJson($base, ['name' => 'Night', 'start_time' => '22:00', 'end_time' => '02:00'])->assertCreated();
        $this->postJson($base, ['name' => 'Early', 'start_time' => '01:00', 'end_time' => '03:00'])->assertUnprocessable();
        $this->postJson($base, ['name' => 'Late', 'start_time' => '23:00', 'end_time' => '23:30'])->assertUnprocessable();
        $this->postJson($base, ['name' => 'Dawn', 'start_time' => '02:00', 'end_time' => '08:00'])->assertCreated();
    }

    public function test_incomplete_zero_length_and_invalid_times_are_rejected(): void
    {
        [$rhythm] = $this->setupRhythm();
        $base = "/api/day-structures/$rhythm->id/chunks";
        $this->postJson($base, ['name' => 'Missing end', 'start_time' => '12:00'])->assertUnprocessable()->assertJsonValidationErrors('end_time');
        $this->postJson($base, ['name' => 'Empty range', 'start_time' => '12:00', 'end_time' => '12:00'])->assertUnprocessable();
        $this->postJson($base, ['name' => 'Invalid', 'start_time' => '25:00', 'end_time' => '12:00'])->assertUnprocessable();
    }

    public function test_new_rhythm_cannot_bypass_time_validation(): void
    {
        [$rhythm] = $this->setupRhythm();
        $this->postJson('/api/day-structures', ['name' => 'Invalid rhythm', 'chunks' => [
            ['name' => 'A', 'start_time' => '08:00', 'end_time' => '10:00'],
            ['name' => 'B', 'start_time' => '09:00', 'end_time' => '11:00'],
        ]])->assertUnprocessable();
        $this->assertSame(1, $rhythm->user->dayStructures()->count());
    }

    public function test_rhythm_creation_is_limited_to_thirty_chunks(): void
    {
        $this->actingAs($this->withPremiumRhythms(User::factory()->create(['role' => 'user'])));
        $chunks = array_map(fn ($index) => ['name' => "Chunk $index"], range(1, 30));

        $this->postJson('/api/day-structures', ['name' => 'Thirty chunks', 'chunks' => $chunks])
            ->assertCreated()
            ->assertJsonCount(30, 'chunks');
        $this->postJson('/api/day-structures', [
            'name' => 'Too many chunks',
            'chunks' => [...$chunks, ['name' => 'Chunk 31']],
        ])->assertUnprocessable()->assertJsonValidationErrors('chunks');
    }

    public function test_single_chunk_creation_cannot_exceed_thirty_chunks(): void
    {
        [$rhythm] = $this->setupRhythm();
        foreach (range(2, 30) as $index) {
            $rhythm->chunks()->create(['name' => "Chunk $index"]);
        }

        $this->postJson("/api/day-structures/$rhythm->id/chunks", ['name' => 'Chunk 31'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('chunks');
        $this->assertSame(30, $rhythm->chunks()->count());
    }

    public function test_reorder_requires_every_owned_chunk_and_persists_the_order(): void
    {
        [$rhythm, $first] = $this->setupRhythm();
        $second = $rhythm->chunks()->create(['name' => 'Evening']);
        $otherUser = User::factory()->create(['role' => 'user']);
        $foreignChunk = $otherUser->dayStructures()->create([
            'name' => 'Other rhythm',
            'type' => 'custom',
        ])->chunks()->create(['name' => 'Private']);

        $this->patchJson("/api/day-structures/$rhythm->id/chunks/reorder", [
            'chunk_ids' => [$first->id],
        ])->assertUnprocessable()->assertJsonValidationErrors('chunk_ids');
        $this->patchJson("/api/day-structures/$rhythm->id/chunks/reorder", [
            'chunk_ids' => [$first->id, $foreignChunk->id],
        ])->assertUnprocessable()->assertJsonValidationErrors('chunk_ids');

        $this->patchJson("/api/day-structures/$rhythm->id/chunks/reorder", [
            'chunk_ids' => [$second->id, $first->id],
        ])->assertOk()->assertJsonPath('chunks.0.id', $second->id)
            ->assertJsonPath('chunks.1.id', $first->id);

        $this->assertSame(1, $second->fresh()->sort_order);
        $this->assertSame(2, $first->fresh()->sort_order);
    }

    public function test_single_chunk_deletion_unassigns_habits_and_tasks(): void
    {
        [$rhythm, $chunk] = $this->setupRhythm();
        $user = $rhythm->user;
        $habit = new Habit;
        $habit->forceFill([
            'title' => 'Read',
            'weekdays' => [1, 2, 3, 4, 5],
            'chunk_id' => $chunk->id,
        ]);
        $user->habits()->save($habit);
        $task = $user->tasks()->create([
            'title' => 'Read notes',
            'planned_date' => '2026-12-11',
            'chunk_id' => $chunk->id,
            'chunk_name_snapshot' => $chunk->name,
        ]);

        $this->deleteJson("/api/day-structures/$rhythm->id/chunks/$chunk->id")->assertNoContent();

        $this->assertNull($habit->fresh()->chunk_id);
        $this->assertNull($task->fresh()->chunk_id);
        $this->assertSame('Morning', $task->fresh()->chunk_name_snapshot);
        $this->assertSoftDeleted('chunks', ['id' => $chunk->id]);
    }

    public function test_removing_a_chunk_unassigns_habits_and_tasks_without_deleting_them(): void
    {
        [$rhythm, $chunk] = $this->setupRhythm();
        $user = $rhythm->user;
        $habit = new Habit;
        $habit->forceFill([
            'title' => 'Read',
            'weekdays' => [1, 2, 3, 4, 5],
            'chunk_id' => $chunk->id,
        ]);
        $user->habits()->save($habit);
        $task = $user->tasks()->create([
            'title' => 'Read notes',
            'planned_date' => '2026-12-11',
            'chunk_id' => $chunk->id,
            'chunk_name_snapshot' => $chunk->name,
        ]);

        $this->patchJson("/api/day-structures/$rhythm->id/chunks", ['chunks' => [
            ['id' => null, 'name' => 'Evening'],
        ]])->assertOk();

        $this->assertNull($habit->fresh()->chunk_id);
        $this->assertNull($task->fresh()->chunk_id);
        $this->assertSame('Read notes', $task->fresh()->title);
        $this->assertSame('Morning', $task->fresh()->chunk_name_snapshot);
        $this->assertSoftDeleted('chunks', ['id' => $chunk->id]);
    }
}
