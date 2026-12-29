<?php

namespace Tests\Feature;

use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BirthdayPreferencesTest extends TestCase
{
    use RefreshDatabase;

    public function test_birthdays_are_optional_and_the_greeting_can_be_dismissed_for_the_year(): void
    {
        $this->travelTo(Carbon::parse('2026-12-16 12:00:00 UTC'));
        $this->actingAs(User::factory()->create());
        $url = '/api/user/birthday';

        $this->getJson($url)->assertOk()->assertJsonPath('needs_onboarding', true);
        $this->patchJson($url, ['finish_onboarding' => true])->assertOk()
            ->assertJsonPath('needs_onboarding', false)->assertJsonPath('birthday', null);
        $this->patchJson($url, ['birthday' => '02-30'])->assertUnprocessable();
        $this->patchJson($url, ['birthday' => '12-16'])->assertOk()->assertJsonPath('show_greeting', true);
        $this->patchJson($url, ['mode' => true, 'dismiss_greeting' => true])->assertOk()
            ->assertJsonPath('mode', true)->assertJsonPath('show_greeting', false);

        $this->getJson($url)->assertOk()->assertJsonPath('mode', true)->assertJsonPath('show_greeting', false);
        $this->travelTo(Carbon::parse('2027-12-16 12:00:00 UTC'));
        $this->getJson($url)->assertOk()->assertJsonPath('show_greeting', true)->assertJsonPath('mode', false);
    }

    public function test_birthday_mode_requires_a_choice_each_year_and_preserves_other_preferences(): void
    {
        $this->travelTo(Carbon::parse('2026-12-29 12:00:00 UTC'));
        $user = User::factory()->create();
        $this->actingAs($user);
        $url = '/api/user/birthday';
        $this->patchJson($url, ['birthday'=>'12-29'])->assertOk()->assertJsonPath('show_greeting',true);
        $this->patchJson($url, ['mode'=>false,'dismiss_greeting'=>true])->assertOk()->assertJsonPath('mode',false)->assertJsonPath('show_greeting',false);
        $user->settings()->update(['decoration_mode'=>'off']);
        $decoration=\App\Models\Decoration::where('name','Birthday glow')->firstOrFail();
        $this->patchJson($url, ['mode'=>true,'dismiss_greeting'=>true])->assertOk()->assertJsonPath('mode',true);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('active.id',$decoration->id)->assertJsonPath('mode','off')->assertJsonPath('event_invitation',null);
        $this->travelTo(Carbon::parse('2026-12-30 12:00:00 UTC'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('active',null)->assertJsonPath('mode','off');
        $this->getJson($url)->assertOk()->assertJsonPath('mode',false);
        $this->travelTo(Carbon::parse('2027-12-29 12:00:00 UTC'));
        $this->getJson($url)->assertOk()->assertJsonPath('mode',false)->assertJsonPath('show_greeting',true);
        $this->patchJson($url,['birthday'=>'12-30'])->assertOk()->assertJsonPath('mode',false);
    }
}
