<?php
namespace Tests\Feature;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
class ChunkCountdownTest extends TestCase
{
 use RefreshDatabase;
 public function test_countdown_and_daytime_choices_are_persisted_independently(): void {
   $user=User::factory()->create(['role'=>'user']);
   $this->actingAs($user)->getJson('/api/user')->assertOk()->assertJsonPath('show_chunk_remaining_time',false)->assertJsonPath('appearance.daytimeMode','auto');
   $this->patchJson('/api/user/settings/chunk-countdown',['show_chunk_remaining_time'=>true])->assertOk()->assertJsonPath('show_chunk_remaining_time',true);
   $this->patchJson('/api/user/settings/theme',['daytime_mode'=>'dark','theme_mode'=>'light'])->assertOk()->assertJsonPath('daytime_mode','dark')->assertJsonPath('theme_mode','light');
   $this->getJson('/api/user')->assertOk()->assertJsonPath('show_chunk_remaining_time',true)->assertJsonPath('appearance.daytimeMode','dark')->assertJsonPath('appearance.mode','light');
   $this->patchJson('/api/user/settings/chunk-countdown',['show_chunk_remaining_time'=>false])->assertOk()->assertJsonPath('show_chunk_remaining_time',false);
   $this->patchJson('/api/user/settings/theme',['daytime_mode'=>'invalid'])->assertUnprocessable();
 }
 public function test_existing_default_rhythm_time_ranges_can_be_set_without_changing_chunks_or_ownership(): void {
   $user=User::factory()->create(['role'=>'user']);
   $rhythm=$user->dayStructures()->create(['name'=>'School day','type'=>'school']);
   $a=$rhythm->chunks()->create(['name'=>'Before school']);$b=$rhythm->chunks()->create(['name'=>'Classes']);
   $user->activeDayStructure()->associate($rhythm)->save();
   $route='/api/day-structures/'.$rhythm->id.'/time-ranges';
   $ranges=[['id'=>$a->id,'start_time'=>'07:00','end_time'=>'08:00'],['id'=>$b->id,'start_time'=>'08:00','end_time'=>'13:00']];
   $this->actingAs($user)->patchJson($route,['chunks'=>$ranges])->assertOk();
   $this->assertEquals('Before school',$a->fresh()->name);$this->assertStringStartsWith('07:00',$a->fresh()->start_time);
   $this->patchJson($route,['chunks'=>[$ranges[0],[...$ranges[1],'start_time'=>'07:30']]])->assertUnprocessable();
   $this->patchJson($route,['chunks'=>[$ranges[0]]])->assertUnprocessable();
   $this->patchJson($route,['chunks'=>[[...$ranges[0],'name'=>'Changed'],$ranges[1]]])->assertUnprocessable();
   $this->actingAs(User::factory()->create(['role'=>'user']))->patchJson($route,['chunks'=>$ranges])->assertNotFound();
 }
}
