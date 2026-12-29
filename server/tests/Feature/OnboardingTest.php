<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OnboardingTest extends TestCase
{
    use RefreshDatabase;
    public function test_optional_setup_is_owned_persistent_and_does_not_grant_journal_access(): void
    {
        $this->getJson('/api/user/onboarding')->assertUnauthorized();
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->patchJson('/api/user/onboarding', ['skip' => true])->assertOk()->assertJsonPath('skipped', true)->assertJsonPath('completed', false);
        $this->patchJson('/api/user/onboarding', ['language' => 'ar', 'timezone' => 'Asia/Amman', 'answers' => ['preferred_work_time' => 'evening', 'focus_minutes' => 30], 'ai_allowed' => true, 'complete' => true])->assertOk()->assertJsonPath('language', 'ar')->assertJsonPath('answers.focus_minutes', 30)->assertJsonPath('completed', true)->assertJsonPath('skipped', false);
        $this->getJson('/api/user')->assertJsonPath('language', 'ar')->assertJsonPath('default_focus_minutes',30);
        $other = User::factory()->create(['role' => 'user']);
        $this->actingAs($other)->getJson('/api/user/onboarding')->assertOk()->assertJsonPath('ai_allowed', false)->assertJsonPath('language', 'en');
        $this->patchJson('/api/user/onboarding', ['answers' => ['private_journal_consent' => true]])->assertUnprocessable();
        $this->patchJson('/api/user/onboarding', ['language' => 'fr'])->assertUnprocessable();
    }
}
