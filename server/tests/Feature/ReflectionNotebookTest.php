<?php

namespace Tests\Feature;

use App\Models\ReflectionPage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ReflectionNotebookTest extends TestCase
{
    use RefreshDatabase;

    public function test_overview_check_in_is_scoped_to_local_week_and_never_exposes_journal_text(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-12-31 22:00:00', 'UTC'));
        $user = User::factory()->create(['role' => 'user']);
        $settings = $user->settings()->firstOrCreate([]);
        $settings->timezone = 'Asia/Amman';
        $settings->reflection_ai_mode = 'private';
        $settings->save();
        $other = User::factory()->create(['role' => 'user']);
        $payload = ['title' => 'Private synthetic note', 'font' => 'handwriting', 'ink' => 'theme', 'ai_allowed' => false,
            'content' => [['type' => 'text', 'text' => 'Synthetic private content']]];

        $this->actingAs($user)->getJson('/api/reflections/check-in')->assertExactJson([
            'today' => '2027-01-01', 'written_dates' => [],
        ]);
        foreach (['2026-12-25', '2026-12-26', '2026-12-26', '2027-01-01', '2027-01-02'] as $date) {
            $this->postJson('/api/reflections/pages', [...$payload, 'written_on' => $date])->assertOk();
        }
        $this->actingAs($other)->postJson('/api/reflections/pages', [...$payload, 'written_on' => '2026-12-28'])->assertOk();
        $this->actingAs($user)->getJson('/api/reflections/check-in')->assertExactJson([
            'today' => '2027-01-01', 'written_dates' => ['2026-12-26', '2027-01-01'],
        ]);
        $this->travelBack();
    }

    public function test_legacy_null_title_ink_can_be_saved_as_an_empty_style_list(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'user']))->postJson('/api/reflections/pages', [
            'title' => 'Notes', 'title_ink' => null, 'font' => 'handwriting', 'ink' => 'theme', 'ai_allowed' => false,
            'content' => [['type' => 'text', 'text' => 'A new note']],
        ])->assertOk()->assertJsonPath('page.title_ink', []);
    }

    public function test_autosave_retries_reuse_the_draft_and_blank_drafts_are_rejected(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $draft = [
            'draft_key' => '5afa2134-056d-4c97-a368-1aa11a4b9fa4',
            'title' => '', 'font' => 'handwriting', 'ink' => 'theme', 'ai_allowed' => false,
            'content' => [['type' => 'text', 'text' => '   ']],
        ];

        $this->postJson('/api/reflections/pages', $draft)->assertUnprocessable();
        $this->assertDatabaseCount('reflection_pages', 0);
        $draft['content'][0]['text'] = 'First draft';
        $id = $this->postJson('/api/reflections/pages', $draft)->assertOk()->json('page.id');
        $draft['content'][0]['text'] = 'Latest draft';
        $this->postJson('/api/reflections/pages', $draft)->assertOk()
            ->assertJsonPath('page.id', $id)->assertJsonPath('page.content.0.text', 'Latest draft')
            ->assertJsonPath('page.ai_allowed', false);
        $this->assertDatabaseCount('reflection_pages', 1);
    }

    public function test_pages_keep_formatting_and_are_grouped_and_private_to_the_owner(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X4v8AAAAASUVORK5CYII=';
        $content = [
            ['type' => 'text', 'text' => "  First paragraph 🌱\n ", 'bold' => true,
                'ink_ranges' => [['start' => 18, 'end' => 20, 'color' => '#865a3a', 'font' => 'journal', 'size' => 28, 'bold' => true, 'underline' => false]]],
            ['type' => 'image', 'src' => $image, 'alt' => 'A tiny image', 'size' => 'large'],
        ];
        $payload = ['title' => 'One', 'title_ink' => [['start' => 0, 'end' => 2, 'color' => '#865a3a']],
            'font' => 'serif', 'font_size' => 28, 'ink' => '#503c74', 'ai_allowed' => false, 'content' => $content];
        $this->actingAs($user)->getJson('/api/reflections')->assertOk()->assertJsonPath('mode', 'ask');
        $first = $this->postJson('/api/reflections/pages', $payload)->assertOk()->json('page');
        $second = $this->postJson('/api/reflections/pages', [...$payload, 'title' => 'Two'])
            ->assertOk()->assertJsonPath('previous', $first['id'])->assertJsonPath('position', 2)->json('page');
        $this->getJson('/api/reflections')->assertOk()->assertJsonPath('days.data.0.page_count', 2);
        $this->getJson('/api/reflections/days/'.$first['written_on'])->assertOk()
            ->assertJsonCount(2, 'data')->assertJsonMissingPath('data.0.content');
        $month = substr($first['written_on'], 0, 7);
        $this->getJson('/api/reflections/calendar?month='.$month)->assertExactJson([$first['written_on']]);
        $this->getJson('/api/reflections/pages/'.$first['id'])->assertOk()
            ->assertJsonPath('page.content', $content)->assertJsonPath('page.font', 'serif')
            ->assertJsonPath('page.ink', '#503c74')->assertJsonPath('page.font_size', 28)
            ->assertJsonPath('page.title_ink', $payload['title_ink'])->assertJsonPath('next', $second['id']);

        $this->actingAs(User::factory()->create(['role' => 'user']));
        $this->getJson('/api/reflections/calendar?month='.$month)->assertExactJson([]);
        $this->getJson('/api/reflections/pages/'.$first['id'])->assertNotFound();
        $this->putJson('/api/reflections/pages/'.$first['id'], $payload)->assertNotFound();
    }

    public function test_image_only_pages_autosave_to_the_selected_day_and_keep_their_size(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $past = \App\Support\ActivityDays::today($user)->subDay()->toDateString();
        $image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X4v8AAAAASUVORK5CYII=';
        $payload = ['written_on' => $past, 'font' => 'handwriting', 'ink' => 'theme', 'ai_allowed' => false,
            'content' => [['type' => 'image', 'src' => $image]]];
        $id = $this->actingAs($user)->postJson('/api/reflections/pages', $payload)->assertOk()
            ->assertJsonPath('page.written_on', $past)->assertJsonPath('page.content.0.size', 'medium')->json('page.id');
        $payload['content'][0]['size'] = 'small';
        $this->putJson('/api/reflections/pages/'.$id, $payload)->assertOk();
        $this->getJson('/api/reflections/pages/'.$id)->assertOk()
            ->assertJsonPath('page.written_on', $past)->assertJsonPath('page.content.0.size', 'small')
            ->assertJsonPath('page.ai_allowed', false);
    }

    public function test_ai_uses_only_opted_in_pages_and_never_replaces_manual_energy(): void
    {
        config(['services.gemini.key' => 'test-key', 'services.gemini.model' => 'test-model']);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => '{"energy":"low"}']]]]],
        ])]);
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->putJson('/api/habits/energy', ['energy' => 'high'])->assertOk();
        $payload = ['title' => 'Today', 'font' => 'print', 'ink' => 'theme'];
        $this->postJson('/api/reflections/pages', [...$payload, 'ai_allowed' => false,
            'content' => [['type' => 'text', 'text' => 'Private sentence.']]])->assertOk();
        $this->postJson('/api/reflections/energy-suggestion')->assertUnprocessable();
        $this->postJson('/api/reflections/pages', [...$payload, 'ai_allowed' => true,
            'content' => [['type' => 'text', 'text' => 'I have low energy today.']]])->assertOk();
        $this->postJson('/api/reflections/energy-suggestion')->assertOk()->assertJsonPath('energy', 'low');
        Http::assertSent(fn ($request) => str_contains($request['contents'][0]['parts'][0]['text'], 'I have low energy today.')
            && !str_contains($request['contents'][0]['parts'][0]['text'], 'Private sentence.'));
        $this->getJson('/api/habits/energy')->assertOk()->assertJsonPath('energy', 'high');
        $this->patchJson('/api/reflections/ai-mode', ['mode' => 'private'])->assertOk();
        $this->postJson('/api/reflections/energy-suggestion')->assertUnprocessable();
        $this->assertSame([], ReflectionPage::readableContext($user->fresh()));
        $this->patchJson('/api/reflections/ai-mode', ['mode' => 'ask'])->assertOk();
        $this->assertCount(1, ReflectionPage::readableContext($user->fresh()));
        Http::assertSentCount(1);
    }
}
