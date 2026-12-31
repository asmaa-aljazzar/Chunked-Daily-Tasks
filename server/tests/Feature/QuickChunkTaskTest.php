<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuickChunkTaskTest extends TestCase
{
    use RefreshDatabase;

    public function test_title_only_task_can_be_created_and_edited_on_a_selected_day_and_chunk(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $rhythm = $user->dayStructures()->create(['name' => 'My rhythm', 'type' => 'custom']);
        $chunk = $rhythm->chunks()->create(['name' => 'Reading']);
        $task = $this->actingAs($user)->postJson('/api/tasks', [
            'title' => 'Read chapter one', 'planned_date' => '2027-01-03',
            'chunk_id' => $chunk->id, 'priority' => 'medium',
        ])->assertCreated()->assertJsonPath('chunk_id', $chunk->id)
            ->assertJsonPath('title', 'Read chapter one')->json();
        $this->getJson('/api/tasks?planned_date=2027-01-03')->assertOk()
            ->assertJsonPath('tasks.0.id', $task['id']);
        $this->patchJson('/api/tasks/'.$task['id'], [
            'title' => 'Read chapters one and two', 'description' => 'Take notes',
        ])->assertOk()->assertJsonPath('chunk_id', $chunk->id)
            ->assertJsonPath('description', 'Take notes');
        $this->assertDatabaseHas('tasks', ['id' => $task['id'], 'user_id' => $user->id, 'chunk_id' => $chunk->id, 'title' => 'Read chapters one and two']);

        $other = User::factory()->create();
        $foreign = $other->dayStructures()->create(['name' => 'Private', 'type' => 'custom'])->chunks()->create(['name' => 'Private chunk']);
        $this->postJson('/api/tasks', ['title' => 'Invalid', 'planned_date' => '2027-01-03', 'chunk_id' => $foreign->id])
            ->assertUnprocessable()->assertJsonValidationErrors('chunk_id');
    }
}
