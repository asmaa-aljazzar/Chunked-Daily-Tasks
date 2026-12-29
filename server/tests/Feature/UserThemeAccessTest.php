<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\Theme;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class UserThemeAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_navigation_position_is_saved_per_user_and_returned_in_the_session_user(): void
    {
        $firstUser = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);
        $secondUser = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);

        $this->actingAs($firstUser)->patchJson('/api/user/settings/navigation', ['navigation_position' => 'right'])
            ->assertOk()->assertJsonPath('navigation_position', 'right');

        $this->actingAs($firstUser->fresh())->getJson('/api/user')
            ->assertOk()->assertJsonPath('navigation_position', 'right');
        $this->actingAs($secondUser)->getJson('/api/user')
            ->assertOk()->assertJsonPath('navigation_position', 'sidebar');

        $this->actingAs($secondUser)->patchJson('/api/user/settings/navigation', ['navigation_position' => 'corner'])
            ->assertUnprocessable()->assertJsonValidationErrors('navigation_position');
    }

    private function fixtureThemeIds($response, Theme ...$fixtures): array
    {
        return collect($response->assertOk()->json('themes'))->pluck('id')->intersect(collect($fixtures)->pluck('id'))->values()->all();
    }
    private function theme(string $name, bool $premium): Theme
    {
        $colors = ['primary' => '#294638', 'background' => '#F6F2E9', 'surface' => '#FFFDF8', 'text' => '#243B30', 'accent' => '#C5AB73'];

        return Theme::query()->create([
            'name' => $name,
            'mode' => 'light',
            'colors' => $colors,
            'light_colors' => $colors,
            'dark_colors' => ['primary' => '#C5AB73', 'background' => '#17241E', 'surface' => '#22332A', 'text' => '#F3F0E7', 'accent' => '#D7BD85'],
            'is_active' => true,
            'is_premium' => $premium,
            'access_tier' => $premium ? 'premium' : 'free',
        ]);
    }

    private function themeForPlan(string $name, Plan $plan): Theme
    {
        $theme = $this->theme($name, true);
        $theme->update(['access_tier' => 'plan', 'plan_id' => $plan->id]);

        return $theme;
    }

    public function test_free_user_sees_free_and_all_user_themes_but_not_premium_themes(): void
    {
        $user = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);
        $freeTheme = $this->theme('Free theme', false);
        $premiumTheme = $this->theme('Premium theme', true);
        $allTheme = $this->theme('All users theme', false);
        $allTheme->update(['access_tier' => 'all']);

        $catalog=$this->actingAs($user)->getJson('/api/user/themes')->assertJsonPath('theme_id',null);
        $this->assertSame([$allTheme->id,$freeTheme->id],$this->fixtureThemeIds($catalog,$allTheme,$freeTheme,$premiumTheme));

        $this->patchJson('/api/user/settings/theme', ['theme_id' => $freeTheme->id, 'theme_mode' => 'dark'])
            ->assertOk()
            ->assertJsonPath('theme_id', $freeTheme->id)
            ->assertJsonPath('theme_mode', 'dark')
            ->assertJsonFragment(['id'=>$freeTheme->id,"dark_colors"=>$freeTheme->dark_colors]);

        $this->patchJson('/api/user/settings/theme', ['theme_id' => $premiumTheme->id])
            ->assertForbidden();

        $this->patchJson('/api/user/settings/theme', ['theme_id' => $allTheme->id])
            ->assertOk()
            ->assertJsonPath('theme_id', $allTheme->id);

        $this->patchJson('/api/user/settings/theme', ['theme_id' => $freeTheme->id])
            ->assertOk()
            ->assertJsonPath('theme_id', $freeTheme->id);

        $this->actingAs($user->fresh())->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('appearance.theme.id', $freeTheme->id)
            ->assertJsonPath('appearance.mode', 'dark');

        $this->patchJson('/api/user/settings/theme', ['theme_mode' => 'light'])
            ->assertOk()->assertJsonPath('theme_id', $freeTheme->id);
        $this->actingAs($user->fresh())->getJson('/api/user')
            ->assertOk()->assertJsonPath('appearance.mode', 'light');

        $this->actingAs(User::factory()->create(['role' => 'user', 'email_verified_at' => now()]))
            ->getJson('/api/user')->assertOk()->assertJsonPath('appearance.theme', null);
    }

    public function test_premium_user_can_select_premium_themes(): void
    {
        $user = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);
        $premiumTheme = $this->theme('Premium theme', true);
        $allTheme = $this->theme('All users theme', false);
        $allTheme->update(['access_tier' => 'all']);
        $plan = Plan::query()->create([
            'name' => 'Premium',
            'price' => 9.99,
            'currency' => 'USD',
            'billing_interval' => 'month',
            'is_active' => true,
        ]);
        DB::table('subscriptions')->insert([
            'user_id' => $user->id,
            'plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addMonth(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $catalog=$this->actingAs($user)->getJson('/api/user/themes');
        $this->assertSame([$allTheme->id,$premiumTheme->id],$this->fixtureThemeIds($catalog,$allTheme,$premiumTheme));

        $this->patchJson('/api/user/settings/theme', ['theme_id' => $premiumTheme->id])
            ->assertOk()
            ->assertJsonPath('theme_id', $premiumTheme->id);

        $this->patchJson('/api/user/settings/theme', ['theme_id' => $allTheme->id])
            ->assertOk()
            ->assertJsonPath('theme_id', $allTheme->id);
    }

    public function test_themes_can_be_restricted_to_a_specific_paid_plan(): void
    {
        $premium = Plan::query()->create([
            'name' => 'Premium',
            'price' => 9.99,
            'currency' => 'USD',
            'billing_interval' => 'month',
            'is_active' => true,
        ]);
        $pro = Plan::query()->create([
            'name' => 'Pro',
            'price' => 19.99,
            'currency' => 'USD',
            'billing_interval' => 'month',
            'is_active' => true,
        ]);
        $allTheme = $this->theme('All users', false);
        $allTheme->update(['access_tier' => 'all']);
        $premiumTheme = $this->themeForPlan('Premium only', $premium);
        $proTheme = $this->themeForPlan('Pro only', $pro);
        $freeUser = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);

        $catalog=$this->actingAs($freeUser)->getJson('/api/user/themes');
        $this->assertSame([$allTheme->id],$this->fixtureThemeIds($catalog,$allTheme,$premiumTheme,$proTheme));
        $this->patchJson('/api/user/settings/theme', ['theme_id' => $premiumTheme->id])->assertForbidden();

        $premiumUser = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);
        DB::table('subscriptions')->insert([
            'user_id' => $premiumUser->id,
            'plan_id' => $premium->id,
            'status' => 'active',
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addMonth(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $catalog=$this->actingAs($premiumUser)->getJson('/api/user/themes');
        $this->assertSame([$allTheme->id,$premiumTheme->id],$this->fixtureThemeIds($catalog,$allTheme,$premiumTheme,$proTheme));
        $this->patchJson('/api/user/settings/theme', ['theme_id' => $premiumTheme->id])
            ->assertOk()->assertJsonPath('theme_id', $premiumTheme->id);
        $this->patchJson('/api/user/settings/theme', ['theme_id' => $proTheme->id])
            ->assertForbidden();
    }

    public function test_admin_lists_paid_plans_and_can_filter_themes_by_plan(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'email_verified_at' => now()]);
        $premium = Plan::query()->create([
            'name' => 'Premium',
            'price' => 9.99,
            'currency' => 'USD',
            'billing_interval' => 'month',
            'is_active' => true,
        ]);
        $free = Plan::query()->create([
            'name' => 'Free',
            'price' => 0,
            'currency' => 'USD',
            'billing_interval' => 'none',
            'is_active' => true,
        ]);
        $colors = ['primary' => '#294638', 'background' => '#F6F2E9', 'surface' => '#FFFDF8', 'text' => '#243B30', 'accent' => '#C5AB73'];
        $themeId = $this->actingAs($admin)->postJson('/api/admin/themes', [
            'name' => 'Premium theme',
            'mode' => 'light',
            'colors' => $colors,
            'light_colors' => $colors,
            'dark_colors' => $colors,
            'access_tier' => 'plan',
            'plan_id' => $premium->id,
        ])->assertCreated()->json('id');

        $this->actingAs($admin)->getJson('/api/admin/plans/options')
            ->assertOk()->assertJsonCount(1)->assertJsonPath('0.name', 'Premium');
        $this->getJson("/api/admin/themes?tier=plan:{$premium->id}")
            ->assertOk()->assertJsonPath('data.0.id', $themeId)
            ->assertJsonPath('data.0.plan.name', 'Premium');

        $this->postJson('/api/admin/themes', [
            'name' => 'Invalid free plan theme',
            'mode' => 'light',
            'colors' => $colors,
            'light_colors' => $colors,
            'dark_colors' => $colors,
            'access_tier' => 'plan',
            'plan_id' => $free->id,
        ])->assertUnprocessable()->assertJsonValidationErrors('plan_id');
    }

    public function test_admin_can_create_a_theme_with_both_palettes(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'email_verified_at' => now()]);
        $light = ['primary' => '#294638', 'background' => '#F6F2E9', 'surface' => '#FFFDF8', 'text' => '#243B30', 'accent' => '#C5AB73'];
        $dark = ['primary' => '#C5AB73', 'background' => '#17241E', 'surface' => '#22332A', 'text' => '#F3F0E7', 'accent' => '#D7BD85'];

        $this->actingAs($admin)->postJson('/api/admin/themes', [
            'name' => 'Paired theme',
            'mode' => 'light',
            'colors' => $light,
            'light_colors' => $light,
            'dark_colors' => $dark,
            'is_premium' => true,
            'access_tier' => 'premium',
        ])
            ->assertCreated()
            ->assertJsonPath('light_colors.primary', $light['primary'])
            ->assertJsonPath('dark_colors.background', $dark['background'])
            ->assertJsonPath('is_premium', true);

        $id = Theme::query()->where('name', 'Paired theme')->sole()->id;
        $this->patchJson("/api/admin/themes/{$id}", ['light_colors' => null])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('light_colors');
        $this->patchJson("/api/admin/themes/{$id}", ['dark_colors' => null])
            ->assertUnprocessable()->assertJsonValidationErrors('dark_colors');
        $this->patchJson("/api/admin/themes/{$id}", ['light_colors' => $light])
            ->assertOk()->assertJsonPath('light_colors.primary', $light['primary']);
    }

    public function test_admin_can_enable_or_disable_themes_but_cannot_delete_them(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'email_verified_at' => now()]);
        $first = $this->theme('First theme', false);
        $second = $this->theme('Second theme', false);
        $user = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);
        DB::table('user_settings')->insert([
            'user_id' => $user->id,
            'theme_id' => $first->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->actingAs($admin)->patchJson('/api/admin/themes/bulk', [
            'ids' => [$first->id, $second->id],
            'action' => 'disable',
        ])->assertOk()->assertJsonPath('action', 'disable');
        $this->assertDatabaseHas('themes', ['id' => $first->id, 'is_active' => false]);
        $this->assertDatabaseHas('themes', ['id' => $second->id, 'is_active' => false]);

        $this->patchJson('/api/admin/themes/bulk', [
            'ids' => [$first->id],
            'action' => 'enable',
        ])->assertOk();
        $this->assertDatabaseHas('themes', ['id' => $first->id, 'is_active' => true]);

        $this->patchJson('/api/admin/themes/bulk', [
            'ids' => [$first->id, $second->id],
            'action' => 'delete',
        ])->assertUnprocessable();
        $this->deleteJson("/api/admin/themes/{$first->id}")->assertStatus(405);
        $this->assertDatabaseHas('themes', ['id' => $first->id]);
        $this->assertDatabaseHas('themes', ['id' => $second->id]);
        $this->assertDatabaseHas('user_settings', ['user_id' => $user->id, 'theme_id' => $first->id]);
    }

    public function test_legacy_theme_pairing_derives_palette_from_original_colors(): void
    {
        $dark = ['primary' => '#7099B0', 'background' => '#172838', 'surface' => '#23394B', 'text' => '#EAF3FA', 'accent' => '#A3C5DA'];
        $legacy = Theme::query()->create([
            'name' => 'Legacy blue',
            'mode' => 'dark',
            'colors' => $dark,
            'dark_colors' => $dark,
            'light_colors' => ['primary' => '#294638', 'background' => '#F6F2E9', 'surface' => '#FFFDF8', 'text' => '#243B30', 'accent' => '#C5AB73'],
            'is_active' => true,
            'is_premium' => false,
        ]);

        $migration = require database_path('migrations/2026_12_11_170000_pair_legacy_theme_palettes.php');
        $migration->up();

        $paired = $legacy->fresh();
        $this->assertSame($dark, $paired->dark_colors);
        $this->assertNotSame('#F6F2E9', $paired->light_colors['background']);
        $this->assertNotSame('#294638', $paired->light_colors['primary']);
    }
}
