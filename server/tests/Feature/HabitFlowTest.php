<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Plan;
use Illuminate\Support\Facades\DB;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class HabitFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_habits_can_be_reordered_and_bulk_deleted_by_their_owner(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $first = $this->postJson('/api/habits', ['title' => 'Read', 'weekdays' => range(0, 6)])->assertCreated()->json('id');
        $second = $this->postJson('/api/habits', ['title' => 'Walk', 'weekdays' => range(0, 6)])->assertCreated()->json('id');
        $this->patchJson('/api/habits/reorder', ['ids' => [$second, $first]])->assertNoContent();
        $this->getJson('/api/habits')->assertOk()->assertJsonPath('habits.0.id', $second)->assertJsonPath('habits.1.id', $first);
        $this->deleteJson('/api/habits/bulk', ['ids' => [$second, $first]])->assertNoContent();
        $this->getJson('/api/habits')->assertOk()->assertJsonCount(0, 'habits');
    }

    public function test_freeze_allowance_refills_monthly_and_keeps_upgrades_through_a_downgrade(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 12)->setTime(12, 0));
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user);
        $habit = $this->postJson('/api/habits', ['title' => 'Read', 'weekdays' => range(0, 6)])->assertCreated()->json('id');
        $this->putJson('/api/habits/energy', ['energy' => 'low'])->assertOk();
        $this->putJson("/api/habits/{$habit}/freeze", ['frozen' => true])->assertOk();
        $this->getJson('/api/habits')->assertJsonPath('freeze_balance', 1)->assertJsonPath('freeze_refills_on', '2027-01-01');

        $plan = Plan::create(['name' => 'Pro', 'price' => 15, 'currency' => 'JOD', 'billing_interval' => 'month', 'is_active' => true, 'monthly_freezes' => 7]);
        $subscription = DB::table('subscriptions')->insertGetId([
            'user_id' => $user->id, 'plan_id' => $plan->id, 'status' => 'active', 'starts_at' => now(), 'ends_at' => now()->addMonth(),
        ]);
        $this->getJson('/api/habits')->assertJsonPath('freeze_limit', 7)->assertJsonPath('freeze_balance', 6);
        DB::table('subscriptions')->where('id', $subscription)->update(['status' => 'canceled', 'canceled_at' => now()]);
        $this->getJson('/api/habits')->assertJsonPath('freeze_limit', 7)->assertJsonPath('freeze_balance', 6);

        $this->travelTo(now('Asia/Amman')->setDate(2027, 1, 1)->setTime(0, 1));
        $this->getJson('/api/habits?month=2026-12')->assertJsonPath('freeze_limit', 2)
            ->assertJsonPath('freeze_balance', 2)->assertJsonPath('freeze_refills_on', '2027-02-01');
        $this->assertDatabaseHas('habit_freeze_uses', ['user_id' => $user->id, 'used_on' => '2026-12-12']);
    }

    public function test_backfilled_habits_count_toward_goals_without_restoring_a_streak(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 10)->setTime(12, 0));
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $habit = $this->postJson('/api/habits', ['title' => 'Read', 'weekdays' => range(0, 6), 'daily_target' => 3])
            ->assertCreated()->json('id');
        $url = "/api/habits/{$habit}/check-in";
        $this->postJson('/api/activity/visit')->assertOk();
        $this->putJson($url, ['date' => '2026-12-10', 'amount' => 3])->assertOk()->assertJsonPath('streak', 1);
        $this->travel(1)->day();
        $this->postJson('/api/activity/visit')->assertOk();
        $this->putJson($url, ['date' => '2026-12-11', 'amount' => 1])->assertOk();
        $this->travel(1)->day();
        $this->putJson($url, ['date' => '2026-12-11', 'amount' => 3])
            ->assertOk()->assertJsonPath('streak', 0)->assertJsonPath('completions_count', 2);
        $this->putJson($url, ['date' => '2026-12-10', 'amount' => 4])->assertOk();
        $this->putJson($url, ['date' => '2026-12-12', 'amount' => 3])
            ->assertOk()->assertJsonPath('streak', 1);
        $this->getJson('/api/habits?week=2026-12-07')->assertOk()
            ->assertJsonCount(3, 'habits.0.completions')->assertJsonPath('habits.0.completions_count', 3);
        $this->getJson('/api/habits?month=2026-12')->assertOk()
            ->assertJsonCount(3, 'habits.0.completions')->assertJsonPath('habits.0.streak', 1);
        $this->postJson('/api/activity/visit')->assertOk()->assertJsonPath('streak', 1);
        $this->assertDatabaseHas('habit_completions', ['habit_id' => $habit, 'completed_on' => '2026-12-10', 'completed_on_time' => true]);
    }

    public function test_rechecking_a_frozen_habit_restores_gold_until_the_freeze_is_undone(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 12)->setTime(12, 0));
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $habit = $this->postJson('/api/habits', ['title' => 'Read', 'weekdays' => [6]])->assertCreated()->json('id');
        $date = '2026-12-12';
        $checkIn = "/api/habits/{$habit}/check-in";
        $freeze = "/api/habits/{$habit}/freeze";
        $this->putJson('/api/habits/energy', ['energy' => 'low'])->assertOk();
        $this->putJson($freeze, ['frozen' => true])->assertOk();
        $this->putJson($checkIn, ['date' => $date, 'completed' => true, 'complete_frozen' => true])
            ->assertOk()->assertJsonPath('freeze_gold_earned_today', true);
        $this->putJson($checkIn, ['date' => $date, 'completed' => false])
            ->assertOk()->assertJsonPath('completion', null);
        $this->getJson('/api/habits')->assertJsonPath('habits.0.freeze_gold_earned_today', true);
        $this->putJson($checkIn, ['date' => $date, 'completed' => true, 'complete_frozen' => true])
            ->assertOk()->assertJsonPath('completion.completed_while_frozen', true);
        $this->putJson($freeze, ['frozen' => false])->assertOk();
        $this->getJson('/api/habits')->assertJsonPath('habits.0.freeze_gold_earned_today', false)
            ->assertJsonPath('habits.0.completions.0.completed_while_frozen', false)
            ->assertJsonPath('habits.0.checked_in_today', true);
    }

    public function test_frozen_completion_stays_gold_and_spent_days_reduce_the_balance(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 12)->setTime(12, 0));
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $habit = $this->postJson('/api/habits', ['title' => 'Read', 'weekdays' => range(0, 6)])->assertCreated()->json('id');
        $this->putJson('/api/habits/energy', ['energy' => 'low'])->assertOk();
        $this->getJson('/api/habits')->assertJsonPath('freeze_balance', 2);
        $this->putJson("/api/habits/{$habit}/freeze", ['frozen' => true])->assertOk();
        $this->getJson('/api/habits')->assertJsonPath('freeze_balance', 1);
        $this->putJson("/api/habits/{$habit}/check-in", ['date' => '2026-12-12', 'completed' => true, 'complete_frozen' => true])
            ->assertOk()->assertJsonPath('completion.completed_while_frozen', true);
        $this->travel(1)->day();
        $this->getJson('/api/habits')->assertJsonPath('habits.0.completions.0.completed_while_frozen', true)
            ->assertJsonPath('freeze_balance', 1);
        $this->putJson('/api/habits/energy', ['energy' => 'low'])->assertOk();
        $this->putJson("/api/habits/{$habit}/freeze", ['frozen' => true])->assertOk();
        $this->getJson('/api/habits')->assertJsonPath('freeze_balance', 0);
        $this->travel(1)->day();
        $this->putJson('/api/habits/energy', ['energy' => 'low'])->assertOk();
        $this->putJson("/api/habits/{$habit}/freeze", ['frozen' => true])->assertConflict();
    }

    public function test_one_freeze_can_cover_all_unfinished_habits_and_be_undone(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 12)->setTime(12, 0));
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $draft = ['title' => 'Read', 'weekdays' => [6]];
        $first = $this->postJson('/api/habits', $draft)->assertCreated()->json('id');
        $second = $this->postJson('/api/habits', $draft)->assertCreated()->json('id');
        $done = $this->postJson('/api/habits', $draft)->assertCreated()->json('id');
        $this->putJson("/api/habits/{$done}/check-in", ['date' => '2026-12-12', 'completed' => true])->assertOk();
        $this->putJson('/api/habits/energy', ['energy' => 'low'])->assertOk();
        $this->putJson('/api/habits/freeze', ['frozen' => true])->assertOk();
        $this->assertDatabaseCount('habit_freezes', 2);
        $this->assertDatabaseCount('habit_freeze_uses', 1);
        $this->getJson('/api/habits')->assertJsonPath('freeze_balance', 1);
        $this->putJson('/api/habits/freeze', ['frozen' => true])->assertOk();
        $this->assertDatabaseCount('habit_freeze_uses', 1);
        $this->assertDatabaseMissing('habit_freezes', ['habit_id' => $done]);
        $this->putJson("/api/habits/{$first}/freeze", ['frozen' => false])->assertOk();
        $this->assertDatabaseHas('habit_freezes', ['habit_id' => $second]);
        $this->getJson('/api/habits')->assertJsonPath('freeze_available', false);
        $this->putJson('/api/habits/freeze', ['frozen' => false])->assertOk();
        $this->getJson('/api/habits')->assertJsonPath('freeze_available', true);
    }

    public function test_low_energy_unlocks_one_freeze_that_preserves_the_streak(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 10)->setTime(12, 0));
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $draft = ['title' => 'Read', 'weekdays' => [0, 1, 2, 3, 4, 5, 6]];
        $habit = $this->postJson('/api/habits', $draft)->assertCreated()->json('id');
        $other = $this->postJson('/api/habits', $draft)->assertCreated()->json('id');
        $this->putJson("/api/habits/{$habit}/check-in", ['date' => '2026-12-10', 'completed' => true])->assertOk();
        $this->travel(1)->day();
        $this->putJson("/api/habits/{$habit}/freeze", ['frozen' => true])->assertConflict();
        $this->putJson('/api/habits/energy', ['note' => 'A long morning'])->assertOk();
        $this->putJson('/api/habits/energy', ['energy' => 'low'])->assertOk()
            ->assertJsonPath('energy_average', 1)->assertJsonPath('energy_days', 1)
            ->assertJsonPath('note', 'A long morning');
        $this->getJson('/api/habits')->assertJsonPath('freeze_available', true);
        $this->putJson("/api/habits/{$habit}/freeze", ['frozen' => true])->assertOk();
        $this->putJson("/api/habits/{$other}/freeze", ['frozen' => true])->assertConflict();
        $this->putJson("/api/habits/{$habit}/check-in", ['date' => '2026-12-11', 'completed' => true])
            ->assertConflict()->assertJsonPath('message', 'Undo today’s freeze before logging progress.');
        $this->putJson("/api/habits/{$habit}/freeze", ['frozen' => false])->assertOk();
        $this->getJson('/api/habits')->assertJsonPath('freeze_available', true);
        $this->putJson("/api/habits/{$habit}/freeze", ['frozen' => true])->assertOk();
        $this->travel(1)->day();
        $this->putJson('/api/habits/freeze', ['frozen' => false, 'date' => '2026-12-11'])
            ->assertConflict();
        $this->assertDatabaseHas('habit_freezes', ['habit_id' => $habit, 'frozen_on' => '2026-12-11']);
        $this->getJson('/api/habits')->assertJsonPath('freeze_available', false)
            ->assertJsonPath('habits.0.frozen_days', ['2026-12-11'])
            ->assertJsonPath('habits.0.streak', 1)->assertJsonPath('habits.0.completions_count', 1);
    }

    public function test_fire_is_reserved_for_streaks_and_other_animated_emoji_can_be_saved(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $draft = ['title' => 'Read', 'weekdays' => [1], 'animated' => true];

        $this->actingAs($user)->postJson('/api/habits', [...$draft, 'symbol' => '🔥'])
            ->assertUnprocessable()->assertJsonValidationErrors('symbol');
        $id = $this->postJson('/api/habits', [...$draft, 'symbol' => '💡'])
            ->assertCreated()->assertJsonPath('symbol', '💡')->json('id');
        $this->patchJson("/api/habits/{$id}", [...$draft, 'symbol' => '🔥️'])
            ->assertUnprocessable()->assertJsonValidationErrors('symbol');
        $this->patchJson("/api/habits/{$id}", [...$draft, 'symbol' => '💧'])
            ->assertOk()->assertJsonPath('symbol', '💧');
    }

    public function test_a_new_habit_can_backfill_three_days_and_new_daily_targets_are_whole_numbers(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 9)->setTime(12, 0));
        $user = User::factory()->create(['role' => 'user']);
        $draft = ['title' => 'Read', 'weekdays' => [3], 'unit' => 'pages', 'daily_target' => 3];
        $this->actingAs($user)->postJson('/api/habits', [...$draft, 'daily_target' => 1.5])
            ->assertUnprocessable()->assertJsonValidationErrors('daily_target');
        $id = $this->postJson('/api/habits', $draft)->assertCreated()->json('id');
        $url = "/api/habits/{$id}/check-in";
        $this->putJson($url, ['date' => '2026-12-05', 'amount' => 3])->assertConflict();
        $this->putJson($url, ['date' => '2026-12-06', 'amount' => 3])->assertOk();
        $this->putJson($url, ['date' => '2026-12-07', 'amount' => 3])->assertOk();
        $this->putJson($url, ['date' => '2026-12-08', 'amount' => 5])->assertOk()
            ->assertJsonPath('completion.completed_count', 5)->assertJsonPath('completion.target_count', 3);
        $this->putJson($url, ['date' => '2026-12-09', 'amount' => 4])->assertOk()
            ->assertJsonPath('completions_count', 4);

        $model = $user->habits()->findOrFail($id);
        $model->daily_target = 1.5;
        $model->save();
        $this->patchJson("/api/habits/{$id}", [...$draft, 'daily_target' => 1.5])
            ->assertOk()->assertJsonPath('daily_target', 1.5);
        $this->patchJson("/api/habits/{$id}", [...$draft, 'daily_target' => 1.7])
            ->assertUnprocessable()->assertJsonValidationErrors('daily_target');
    }

    public function test_each_habit_has_its_own_optional_goal(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $read = ['title' => 'Read', 'weekdays' => [1, 3], 'goal' => 'Finish one novel this month.'];
        $walk = ['title' => 'Walk', 'weekdays' => [2], 'goal' => 'Get some fresh air after work.'];
        $id = $this->actingAs($user)->postJson('/api/habits', $read)->assertCreated()
            ->assertJsonPath('goal', $read['goal'])->json('id');
        $this->postJson('/api/habits', $walk)->assertCreated();
        $this->getJson('/api/habits')->assertOk()
            ->assertJsonFragment(['title' => 'Read', 'goal' => $read['goal']])
            ->assertJsonFragment(['title' => 'Walk', 'goal' => $walk['goal']]);
        $this->patchJson("/api/habits/{$id}", ['title' => 'Evening reading', 'weekdays' => [2, 4]])
            ->assertOk()->assertJsonPath('goal', $read['goal']);
        $this->patchJson("/api/habits/{$id}", [...$read, 'goal' => null])->assertOk()->assertJsonPath('goal', null);
    }

    public function test_habit_and_day_streaks_respect_their_separate_rules(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 7)->setTime(12, 0));
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->postJson('/api/activity/visit')->assertOk()->assertJsonPath('streak', 0);
        $habit = $this->postJson('/api/habits', ['title' => 'Study', 'weekdays' => [1, 3]])
            ->assertCreated()->json('id');
        $this->putJson("/api/habits/{$habit}/check-in", ['date' => '2026-12-07', 'amount' => 1])
            ->assertOk()->assertJsonPath('streak', 1);
        $this->postJson('/api/activity/visit')->assertOk()->assertJsonPath('streak', 1);
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 8)->setTime(12, 0));
        $this->postJson('/api/activity/visit')->assertOk()->assertJsonPath('streak', 1)->assertJsonPath('completed_today', false);
        $user->tasks()->create(['title' => 'Task', 'completed_at' => now()]);
        $this->postJson('/api/activity/visit')->assertOk()->assertJsonPath('streak', 2);
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 9)->setTime(12, 0));
        $this->putJson("/api/habits/{$habit}/check-in", ['date' => '2026-12-09', 'amount' => 1])
            ->assertOk()->assertJsonPath('streak', 2);
        $this->getJson('/api/habits')->assertOk()->assertJsonPath('habits.0.streak', 2);
        $this->postJson('/api/activity/visit')->assertOk()->assertJsonPath('streak', 3);
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 11)->setTime(12, 0));
        $this->postJson('/api/activity/visit')->assertOk()->assertJsonPath('streak', 0);
    }

    public function test_advice_uses_the_saved_goal_energy_and_only_shared_reflection_pages(): void
    {
        config(['services.gemini.key' => 'test-key', 'services.gemini.model' => 'test-model']);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => '{"tip":"Keep one small morning habit."}']]]]],
        ])]);
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->putJson('/api/habits/intention', ['intention' => 'Make space to study'])
            ->assertOk()->assertJsonPath('intention', 'Make space to study');
        $this->putJson('/api/habits/energy', ['energy' => 'low', 'note' => 'My mornings have been busy'])
            ->assertOk()->assertJsonPath('note', 'My mornings have been busy');
        $this->getJson('/api/habits')->assertOk()->assertJsonPath('intention', 'Make space to study');
        $this->postJson('/api/reflections/pages', [
            'title' => 'Morning', 'font' => 'handwriting', 'ink' => 'theme', 'ai_allowed' => true,
            'content' => [['type' => 'text', 'text' => 'I want a slower morning.']],
        ])->assertOk();
        $this->postJson('/api/habits/advice')->assertOk()->assertJsonPath('tip', 'Keep one small morning habit.');
        Http::assertSent(function ($request) {
            $context = json_decode($request['contents'][0]['parts'][0]['text'], true);

            return $context['intention'] === 'Make space to study'
                && $context['check_in_today']['energy'] === 'low'
                && !array_key_exists('note', $context['check_in_today'])
                && array_column($context['recent_reflections'], 'preview') === ['I want a slower morning.'];
        });
    }

    public function test_week_view_spans_months_and_keeps_separate_goals(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 1)->setTime(12, 0));
        $user = User::factory()->create(['role' => 'user']);
        $draft = ['title' => 'Bike ride', 'weekdays' => [0, 1, 2, 3, 4, 5, 6],
            'symbol' => '🚴', 'weekly_goal' => 3, 'monthly_goal' => 12];
        $this->actingAs($user)->postJson('/api/habits', [...$draft, 'weekly_goal' => 8])
            ->assertUnprocessable()->assertJsonValidationErrors('weekly_goal');
        $this->postJson('/api/habits', [...$draft, 'symbol' => 'unknown'])
            ->assertUnprocessable()->assertJsonValidationErrors('symbol');
        $this->travelTo(now('Asia/Amman')->setDate(2026, 11, 29)->setTime(12, 0));
        $id = $this->postJson('/api/habits', $draft)->assertCreated()
            ->assertJsonPath('weekly_goal', 3)->assertJsonPath('monthly_goal', 12)->assertJsonPath('symbol', '🚴')->json('id');
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 7)->setTime(12, 0));
        foreach (['2026-11-29', '2026-11-30', '2026-12-06', '2026-12-07'] as $date) {
            $this->putJson("/api/habits/{$id}/check-in", ['date' => $date, 'amount' => 1])->assertOk();
        }
        $this->getJson('/api/habits?week=2026-12-03')->assertOk()
            ->assertJsonPath('week', '2026-11-30')->assertJsonPath('month', null)
            ->assertJsonCount(2, 'habits.0.completions')
            ->assertJsonFragment(['completed_on' => '2026-11-30'])
            ->assertJsonFragment(['completed_on' => '2026-12-06']);
        $this->getJson('/api/habits?month=2026-12')->assertOk()
            ->assertJsonPath('month', '2026-12')->assertJsonCount(2, 'habits.0.completions');
    }

    public function test_monthly_measured_progress_keeps_its_original_target_and_unit(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 11, 30)->setTime(12, 0));
        $owner = User::factory()->create(['role' => 'user']);
        $rhythm = $owner->dayStructures()->create(['name' => 'Daily', 'type' => 'custom']);
        $owner->activeDayStructure()->associate($rhythm)->save();
        $chunk = $rhythm->chunks()->create(['name' => 'Morning', 'sort_order' => 0]);
        $draft = ['title' => 'Read', 'weekdays' => [0, 1, 2, 3, 4, 5, 6], 'daily_target' => 3, 'unit' => 'pages',
            'add_to_day' => true, 'planned_time' => '08:30', 'chunk_id' => $chunk->id,
            'color' => '#7b412c', 'symbol' => '📚', 'animated' => false, 'monthly_goal' => 15];
        $id = $this->actingAs($owner)->postJson('/api/habits', $draft)->assertCreated()
            ->assertJsonPath('chunk_id', $chunk->id)->assertJsonPath('color', '#7b412c')->assertJsonPath('animated', false)->json('id');
        $url = "/api/habits/{$id}/check-in";
        $this->putJson($url, ['date' => '2026-11-30', 'amount' => 3])->assertOk()->assertJsonPath('completions_count', 1);

        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 11)->setTime(12, 0));
        $this->putJson($url, ['date' => '2026-12-10', 'amount' => 1.5])->assertOk()
            ->assertJsonPath('completion.completed_count', 1.5)->assertJsonPath('completions_count', 1);
        $this->patchJson("/api/habits/{$id}", [...$draft, 'daily_target' => 20, 'unit' => 'minutes'])->assertOk();
        $this->putJson($url, ['date' => '2026-12-10', 'amount' => 3])->assertOk()
            ->assertJsonPath('completion.target_count', 3)->assertJsonPath('completion.unit', 'pages')->assertJsonPath('completions_count', 2);
        $this->getJson('/api/habits?month=2026-12')->assertOk()->assertJsonCount(1, 'habits.0.completions')
            ->assertJsonPath('habits.0.completions.0.completed_on', '2026-12-10')
            ->assertJsonPath('chunks.0.id', $chunk->id);
        $this->getJson('/api/habits?month=2026-11')->assertOk()->assertJsonCount(1, 'habits.0.completions')
            ->assertJsonPath('habits.0.completions.0.completed_on', '2026-11-30');
        $this->putJson($url, ['date' => '2026-12-12', 'amount' => 1])->assertConflict();
        $this->putJson($url, ['date' => '2026-11-26', 'amount' => 1])->assertConflict();
    }

    public function test_ai_can_choose_only_an_approved_icon(): void
    {
        config(['services.gemini.key' => 'test-key', 'services.gemini.model' => 'test-model']);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::sequence()
            ->push(['candidates' => [['content' => ['parts' => [['text' => 'read']]]]]])
            ->push(['candidates' => [['content' => ['parts' => [['text' => 'anything-else']]]]]])]);
        $user = User::factory()->create(['role' => 'user']);

        $this->actingAs($user)->postJson('/api/habits/icon', ['title' => 'Read three pages'])
            ->assertOk()->assertJsonPath('symbol', 'read');
        $this->postJson('/api/habits/icon', ['title' => 'Unknown action'])
            ->assertOk()->assertJsonPath('symbol', null);
    }

    public function test_habits_can_be_created_edited_archived_and_restored_by_their_owner(): void
    {
        $this->getJson('/api/habits')->assertUnauthorized();
        $owner = User::factory()->create(['role' => 'user']);
        $other = User::factory()->create(['role' => 'user']);
        $draft = ['title' => 'Read', 'description' => 'One page', 'weekdays' => [1, 4]];
        $id = $this->actingAs($owner)->postJson('/api/habits', $draft)->assertCreated()
            ->assertJsonPath('weekdays', [1, 4])->json('id');

        $this->actingAs($other)->getJson('/api/habits')->assertOk()->assertJsonPath('habits', []);
        $this->patchJson("/api/habits/{$id}", ['archived' => true])->assertNotFound();

        $this->actingAs($owner)->patchJson("/api/habits/{$id}", [...$draft, 'weekdays' => []])
            ->assertUnprocessable()->assertJsonValidationErrors('weekdays');
        $this->patchJson("/api/habits/{$id}", [...$draft, 'title' => 'Read after lunch'])
            ->assertOk()->assertJsonPath('title', 'Read after lunch');
        $archived = $this->patchJson("/api/habits/{$id}", ['archived' => true])->assertOk()->json('archived_at');
        $this->assertNotNull($archived);
        $this->patchJson("/api/habits/{$id}", ['archived' => false])->assertOk()->assertJsonPath('archived_at', null);
    }

    public function test_checking_in_is_idempotent_and_preserved_by_editing_and_archiving(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 10)->setTime(12, 0));
        $owner = User::factory()->create(['role' => 'user']);
        $draft = ['title' => 'Walk', 'weekdays' => [4]];
        $id = $this->actingAs($owner)->postJson('/api/habits', $draft)->assertCreated()->json('id');
        $checkIn = ['date' => '2026-12-10', 'completed' => true];
        $url = "/api/habits/{$id}/check-in";

        $this->putJson($url, [...$checkIn, 'date' => '2026-12-11'])->assertConflict();
        $this->putJson($url, $checkIn)->assertOk()->assertJsonPath('checked_in_today', true);
        $this->putJson($url, $checkIn)->assertOk()->assertJsonPath('completions_count', 1);
        $this->patchJson("/api/habits/{$id}", [...$draft, 'weekdays' => [5]])
            ->assertOk()->assertJsonPath('checked_in_today', true);
        $this->patchJson("/api/habits/{$id}", ['archived' => true])->assertOk()->assertJsonPath('completions_count', 1);
        $this->putJson($url, $checkIn)->assertNotFound();
        $this->patchJson("/api/habits/{$id}", ['archived' => false])->assertOk()->assertJsonPath('completions_count', 1);
        $this->putJson($url, [...$checkIn, 'completed' => false])->assertOk()->assertJsonPath('completions_count', 0);
        $this->putJson($url, $checkIn)->assertConflict();
        $this->assertDatabaseCount('habit_completions', 0);
    }

    public function test_a_habit_owner_can_permanently_delete_a_habit_and_its_check_ins(): void
    {
        $this->travelTo(now('Asia/Amman')->setDate(2026, 12, 12)->setTime(12, 0));
        $owner = User::factory()->create(['role' => 'user']);
        $habitId = $this->actingAs($owner)->postJson('/api/habits', ['title' => 'Read', 'weekdays' => [6]])->assertCreated()->json('id');
        $this->putJson("/api/habits/{$habitId}/check-in", ['date' => '2026-12-12', 'amount' => 1])->assertOk();
        $other = User::factory()->create(['role' => 'user']);
        $this->actingAs($other)->deleteJson("/api/habits/{$habitId}")->assertNotFound();
        $this->actingAs($owner)->deleteJson("/api/habits/{$habitId}")->assertNoContent();
        $this->assertDatabaseMissing('habits', ['id' => $habitId]);
        $this->assertDatabaseCount('habit_completions', 0);
    }
}
