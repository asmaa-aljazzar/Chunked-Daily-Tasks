<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\ActivityDays;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use Tests\Concerns\HasPremiumRhythmAccess;

class DayRhythmHistoryTest extends TestCase
{
    use RefreshDatabase, HasPremiumRhythmAccess;
    public function test_past_rhythm_survives_edits_and_an_explicit_change_does_not_change_today(): void
    {
        $user = $this->withPremiumRhythms(User::factory()->create(['role' => 'user']));
        $rhythm = $user->dayStructures()->create(['name' => 'Original', 'type' => 'custom']);
        $chunk = $rhythm->chunks()->create(['name' => 'Morning', 'start_time' => '08:00', 'end_time' => '12:00', 'sort_order' => 1]);
        $user->activeDayStructure()->associate($rhythm)->save();
        $date = ActivityDays::today($user)->subDay()->toDateString();
        $task = $user->tasks()->create(['title' => 'Old task', 'planned_date' => $date, 'chunk_id' => $chunk->id, 'chunk_name_snapshot' => 'Morning']);
        $this->actingAs($user)->getJson('/api/day-structures?date='.$date)->assertOk()->assertJsonPath('day_rhythm.chunks.0.name', 'Morning');
        $this->patchJson('/api/day-structures/'.$rhythm->id.'/chunks', ['chunks' => [['id' => $chunk->id, 'name' => 'New name', 'start_time' => '09:00', 'end_time' => '13:00']]])->assertOk();
        $this->getJson('/api/day-structures?date='.$date)->assertOk()->assertJsonPath('day_rhythm.chunks.0.name', 'Morning')->assertJsonPath('day_rhythm.chunks.0.start_time', '08:00')->assertJsonPath('current_day_structure.chunks.0.name', 'New name');
        $other = $user->dayStructures()->create(['name' => 'Other', 'type' => 'custom']);
        $new = $other->chunks()->create(['name' => 'New name', 'sort_order' => 1]);
        $this->putJson('/api/day-structures/dates/'.$date, ['id' => $other->id])->assertOk()->assertJsonPath('rhythm.id', $other->id);
        $this->assertSame($rhythm->id, $user->fresh()->active_day_structure_id);
        $this->assertSame($new->id, $task->fresh()->chunk_id);
        $outsider = User::factory()->create(['role' => 'user']);
        $this->actingAs($outsider)->putJson('/api/day-structures/dates/'.$date, ['id' => $rhythm->id])->assertNotFound();
    }
}
