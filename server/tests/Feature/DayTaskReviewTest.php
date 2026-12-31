<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DayTaskReviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_marking_overdue_tasks_done_keeps_their_original_day_and_chunk(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 11)->setTime(12, 0));
        $user = User::factory()->create(['role' => 'user']);
        $rhythm = $user->dayStructures()->create(['name' => 'Weekday', 'type' => 'custom']);
        $chunk = $rhythm->chunks()->create(['name' => 'Morning']);
        $first = $user->tasks()->create(['title' => 'First', 'planned_date' => '2026-12-09', 'chunk_id' => $chunk->id]);
        $second = $user->tasks()->create(['title' => 'Second', 'planned_date' => '2026-12-10']);
        $today = $user->tasks()->create(['title' => 'Today', 'planned_date' => '2026-12-11']);
        $this->actingAs($user)->patchJson('/api/tasks/review', ['tasks' => [
            ['id' => $first->id, 'mark_done' => true], ['id' => $today->id, 'mark_done' => true],
        ]])->assertConflict();
        $this->assertNull($first->fresh()->completed_at);

        $this->patchJson('/api/tasks/review', ['tasks' => [
            ['id' => $first->id, 'mark_done' => true], ['id' => $second->id, 'mark_done' => true],
        ]])->assertOk()->assertJsonPath('tasks.0.chunk_id', $chunk->id)->assertJsonCount(2, 'tasks');
        $this->assertNotNull($first->fresh()->completed_at);
        $this->assertNotNull($second->fresh()->completed_at);
        $this->assertSame('2026-12-09', $first->fresh()->planned_date->toDateString());
        $this->assertSame('2026-12-10', $second->fresh()->planned_date->toDateString());
        $this->getJson('/api/tasks?planned_date=2026-12-09&overdue_before=2026-12-11')
            ->assertOk()->assertJsonPath('tasks.0.id', $first->id)->assertJsonCount(0, 'overdue_tasks');
    }

    public function test_rollover_keeps_one_task_with_its_chunk_and_stops_after_completion_or_unpinning(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $rhythm = $user->dayStructures()->create(['name' => 'Weekday', 'type' => 'custom']);
        $chunk = $rhythm->chunks()->create(['name' => 'Morning']);
        $user->activeDayStructure()->associate($rhythm)->save();
        $pinned = $user->tasks()->create([
            'title' => 'Keep working', 'planned_date' => '2026-12-08', 'pinned' => true, 'chunk_id' => $chunk->id,
        ]);
        $overdue = $user->tasks()->create(['title' => 'Review me', 'planned_date' => '2026-12-09']);
        $unpinned = $user->tasks()->create(['title' => 'Unpin me', 'planned_date' => '2026-12-10', 'pinned' => true]);
        $foreign = User::factory()->create(['role' => 'user'])->tasks()->create([
            'title' => 'Private', 'planned_date' => '2026-12-08', 'pinned' => true,
        ]);

        $this->actingAs($user)->getJson('/api/tasks?overdue_before=2026-12-10')
            ->assertOk()->assertJsonCount(1, 'overdue_tasks')->assertJsonPath('overdue_tasks.0.id', $overdue->id);
        for ($attempt = 0; $attempt < 2; $attempt++) {
            $this->postJson('/api/tasks/carry-pinned', ['today' => '2026-12-10'])->assertNoContent();
        }
        $this->getJson('/api/tasks?planned_date=2026-12-10')
            ->assertOk()->assertJsonCount(2, 'tasks')->assertJsonPath('tasks.0.id', $pinned->id)
            ->assertJsonPath('tasks.0.chunk_id', $chunk->id);
        $this->assertSame('2026-12-08', $foreign->fresh()->planned_date->toDateString());

        $this->patchJson("/api/tasks/{$pinned->id}", ['completed_at' => now()->toIso8601String()])
            ->assertOk()->assertJsonPath('pinned', false);
        $this->patchJson("/api/tasks/{$unpinned->id}", ['pinned' => false])->assertOk();
        $this->postJson('/api/tasks/carry-pinned', ['today' => '2026-12-11'])->assertNoContent();
        $this->getJson('/api/tasks?planned_date=2026-12-11&overdue_before=2026-12-11')
            ->assertOk()->assertJsonCount(0, 'tasks')->assertJsonCount(2, 'overdue_tasks')
            ->assertJsonPath('overdue_tasks.0.id', $unpinned->id);
    }

    public function test_bulk_review_validates_ownership_and_keeps_unscheduled_tasks_recoverable(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $other = User::factory()->create(['role' => 'user']);
        $input = ['title' => 'Review task', 'planned_date' => '2026-12-09'];
        $keep = $user->tasks()->create($input);
        $remove = $user->tasks()->create($input);
        $foreign = $other->tasks()->create($input);

        $this->actingAs($user)->patchJson('/api/tasks/review', ['tasks' => [
            ['id' => $keep->id, 'planned_date' => null],
            ['id' => $foreign->id, 'delete' => true],
        ]])->assertNotFound();
        $this->assertSame('2026-12-09', $keep->fresh()->planned_date->toDateString());

        $this->patchJson('/api/tasks/review', ['tasks' => [
            ['id' => $keep->id, 'planned_date' => null, 'chunk_id' => null, 'pinned' => false],
            ['id' => $remove->id, 'delete' => true],
        ]])->assertOk()->assertJsonPath('tasks.0.planned_date', null)->assertJsonPath('deleted_ids.0', $remove->id);
        $this->assertSoftDeleted('tasks', ['id' => $remove->id]);
        $this->getJson('/api/tasks?planned_date=2026-12-10&overdue_before=2026-12-10')
            ->assertOk()->assertJsonCount(0, 'overdue_tasks')->assertJsonPath('unscheduled_tasks.0.id', $keep->id);
        $this->patchJson('/api/tasks/review', ['tasks' => [
            ['id' => $keep->id, 'planned_date' => '2026-12-10', 'pinned' => true],
        ]])->assertOk()->assertJsonPath('tasks.0.pinned', true);
        $this->postJson('/api/tasks/carry-pinned', ['today' => '2026-12-11'])->assertNoContent();
        $this->assertSame('2026-12-11', $keep->fresh()->planned_date->toDateString());
    }

    public function test_bulk_delete_can_remove_completed_tasks(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $task = $user->tasks()->create([
            'title' => 'Completed task',
            'planned_date' => '2026-12-10',
            'completed_at' => now(),
        ]);

        $this->actingAs($user)->patchJson('/api/tasks/review', ['tasks' => [
            ['id' => $task->id, 'delete' => true],
        ]])->assertOk()->assertJsonPath('deleted_ids.0', $task->id);

        $this->assertSoftDeleted('tasks', ['id' => $task->id]);
    }

    public function test_checklist_progress_completes_the_parent_only_after_every_step(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $other = User::factory()->create(['role' => 'user']);
        $taskId = $this->actingAs($user)->postJson('/api/tasks', [
            'title' => 'Prepare the presentation',
            'planned_date' => '2026-12-12',
            'checklist_items' => [
                ['title' => 'Gather the key numbers'],
                ['title' => 'Review the draft'],
                ['title' => 'Prepare the slides'],
                ['title' => 'Practice the introduction'],
            ],
        ])->assertCreated()->assertJsonCount(4, 'checklist_items')->json('id');
        $steps = $this->getJson('/api/tasks?planned_date=2026-12-12')->assertOk()->json('tasks.0.checklist_items');
        $this->patchJson("/api/tasks/{$taskId}", ['completed_at' => now()->toIso8601String()])
            ->assertUnprocessable();
        $this->actingAs($other)->patchJson("/api/tasks/{$taskId}/checklist/{$steps[0]['id']}", ['completed' => true])->assertNotFound();

        $this->actingAs($user)->patchJson("/api/tasks/{$taskId}/checklist/{$steps[0]['id']}", ['completed' => true])
            ->assertOk()->assertJsonPath('completed_at', null);
        $this->patchJson("/api/tasks/{$taskId}/checklist/{$steps[1]['id']}", ['completed' => true])
            ->assertOk()->assertJsonPath('completed_at', null);
        $this->patchJson("/api/tasks/{$taskId}/checklist/{$steps[2]['id']}", ['completed' => true])
            ->assertOk()->assertJsonPath('completed_at', null);
        $this->patchJson("/api/tasks/{$taskId}/checklist/{$steps[3]['id']}", ['completed' => true])
            ->assertOk()->assertJsonPath('checklist_items.3.completed_at', fn ($value) => $value !== null);
        $this->assertNotNull($user->tasks()->findOrFail($taskId)->completed_at);

        $this->patchJson("/api/tasks/{$taskId}/checklist/{$steps[0]['id']}", ['completed' => false])
            ->assertOk()->assertJsonPath('completed_at', null);
        $this->assertNull($user->tasks()->findOrFail($taskId)->completed_at);
    }

    public function test_reorder_and_undo_preserve_task_and_checklist_identity(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user);
        $date = '2026-12-12';
        $first = $this->postJson('/api/tasks', [
            'title' => 'First', 'planned_date' => $date,
            'checklist_items' => [['title' => 'One'], ['title' => 'Two']],
        ])->assertCreated()->json();
        $second = $this->postJson('/api/tasks', ['title' => 'Second', 'planned_date' => $date])->assertCreated()->json();
        $this->patchJson('/api/tasks/reorder', [
            'ids' => [$second['id'], $first['id']], 'date' => $date, 'chunk_id' => null,
        ])->assertOk();
        $steps = array_reverse(array_column($first['checklist_items'], 'id'));
        $this->patchJson("/api/tasks/{$first['id']}/checklist/reorder", ['ids' => $steps])->assertOk();
        $this->deleteJson("/api/tasks/{$first['id']}")->assertNoContent();
        $this->patchJson('/api/tasks/restore', ['ids' => [$first['id']]])->assertOk()->assertJsonPath('tasks.0.id', $first['id']);
        $tasks = $this->getJson('/api/tasks?planned_date='.$date)->assertOk()->json('tasks');
        $this->assertSame([$second['id'], $first['id']], array_column($tasks, 'id'));
        $this->assertSame($steps, collect($tasks[1]['checklist_items'])->sortBy('sort_order')->pluck('id')->all());
    }
}
