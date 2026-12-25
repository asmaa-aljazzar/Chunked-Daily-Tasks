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
        $this->getJson($url)->assertOk()->assertJsonPath('show_greeting', true);
    }
}
