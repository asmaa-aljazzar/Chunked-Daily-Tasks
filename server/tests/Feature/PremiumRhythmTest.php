<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\ActivityDays;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
use Tests\Concerns\HasPremiumRhythmAccess;

class PremiumRhythmTest extends TestCase
{
    use RefreshDatabase, HasPremiumRhythmAccess;

    private function draft(): array
    {
        return ['name' => 'My rhythm', 'chunks' => [['name' => 'Focus']]];
    }

    public function test_free_members_cannot_create_custom_rhythms_through_any_entry_point(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $date = ActivityDays::today($user)->subDay()->toDateString();
        $this->actingAs($user);
        Http::fake();
        $this->postJson('/api/day-structures', $this->draft())->assertForbidden();
        $this->postJson('/api/day-structures/suggestions', ['paragraph' => 'I want to read in the morning.'])->assertForbidden();
        $this->postJson('/api/day-structures/switch/preview', $this->draft())->assertForbidden();
        $this->postJson('/api/day-structures/switch', [...$this->draft(), 'version' => 'test', 'placements' => []])->assertForbidden();
        $this->putJson('/api/day-structures/dates/'.$date, $this->draft())->assertForbidden();
        $this->putJson('/api/day-structures/dates/'.$date, [...$this->draft(), 'template_key' => 'time_of_day'])->assertUnprocessable();
        $this->assertSame(0, $user->dayStructures()->count());
        $this->assertDatabaseCount('ai_daily_usages', 0);
        Http::assertNothingSent();
    }

    public function test_default_rhythms_remain_free_and_cannot_be_customized_through_chunk_routes(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $date = ActivityDays::today($user)->subDay()->toDateString();
        $id = $this->actingAs($user)->postJson('/api/day-structures/from-template', ['template_key' => 'time_of_day'])->assertCreated()->json('id');
        $rhythm = $user->dayStructures()->findOrFail($id);
        $chunk = $rhythm->chunks()->firstOrFail();
        $base = '/api/day-structures/'.$id.'/chunks';
        $this->getJson($base)->assertOk();
        $this->postJson($base, ['name' => 'New'])->assertForbidden();
        $this->patchJson($base.'/'.$chunk->id, ['name' => 'Changed'])->assertForbidden();
        $this->deleteJson($base.'/'.$chunk->id)->assertForbidden();
        $this->patchJson($base.'/reorder', ['chunk_ids' => $rhythm->chunks()->pluck('id')->all()])->assertForbidden();
        $this->patchJson($base, ['chunks' => [['id' => $chunk->id, 'name' => 'Changed']]])->assertForbidden();
        $this->postJson($base.'/suggestions', ['paragraph' => 'I want to study in the morning.'])->assertForbidden();
        $choice = ['template_key' => 'school'];
        $version = $this->postJson('/api/day-structures/switch/preview', $choice)->assertOk()->json('version');
        $this->postJson('/api/day-structures/switch', [...$choice, 'version' => $version, 'placements' => []])->assertOk()->assertJsonPath('rhythm.type', 'school');
        $this->putJson('/api/day-structures/dates/'.$date, ['template_key' => 'work'])->assertOk()->assertJsonPath('rhythm.type', 'work');
        $this->assertSame($chunk->name, $chunk->fresh()->name);
    }

    public function test_subscription_expiration_preserves_existing_rhythm_but_blocks_new_edits_and_creates(): void
    {
        $user = $this->withPremiumRhythms(User::factory()->create(['role' => 'user']));
        $this->actingAs($user);
        $id = $this->postJson('/api/day-structures', $this->draft())->assertCreated()->json('id');
        $this->patchJson('/api/day-structures/'.$id, ['name' => 'Updated'])->assertOk();
        $this->postJson('/api/day-structures/'.$id.'/chunks', ['name' => 'Reading'])->assertCreated();
        $choice = ['name' => 'Another custom rhythm', 'chunks' => [['name' => 'Evening']]];
        $version = $this->postJson('/api/day-structures/switch/preview', $choice)->assertOk()->json('version');
        $user->subscriptions()->update(['ends_at' => now()->subSecond()]);
        $this->postJson('/api/day-structures/switch', [...$choice, 'version' => $version, 'placements' => []])->assertForbidden();
        $this->patchJson('/api/day-structures/'.$id, ['name' => 'Forbidden'])->assertForbidden();
        $this->getJson('/api/day-structures/'.$id)->assertOk()->assertJsonPath('name', 'Updated');
        $this->patchJson('/api/day-structures/'.$id.'/activate')->assertOk();
        $this->deleteJson('/api/day-structures/'.$id)->assertNoContent();
    }

    public function test_beta_testing_grants_and_revokes_custom_rhythm_access(): void
    {
        $user = User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $this->app['env'] = 'local';
        config(['app.debug'=>true,'app.appearance_testing'=>true,'sanctum.stateful'=>['localhost']]);
        $this->actingAs($user)->withHeaders(['Origin'=>'http://localhost'])->withSession([])
            ->withCredentials()->withCookie(config('session.cookie'),session()->getId())->withHeader('X-CSRF-TOKEN',session()->token());
        $this->postJson('/api/day-structures', $this->draft())->assertForbidden();
        $this->patchJson('/api/user/appearance-testing',['enabled'=>true])->assertOk()->assertJsonPath('beta_test_access',true);
        $id = $this->postJson('/api/day-structures', $this->draft())->assertCreated()->json('id');
        $this->patchJson('/api/user/appearance-testing',['enabled'=>false])->assertOk()->assertJsonPath('beta_test_access',false);
        $this->postJson('/api/day-structures', $this->draft())->assertForbidden();
        $this->getJson('/api/day-structures/'.$id)->assertOk();
        $this->assertDatabaseCount('subscriptions',0);
    }
}
