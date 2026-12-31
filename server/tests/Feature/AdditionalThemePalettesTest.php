<?php

namespace Tests\Feature;

use App\Models\Theme;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AdditionalThemePalettesTest extends TestCase
{
    use RefreshDatabase;

    private function luminance(string $hex): float
    {
        $rgb = array_map(fn($channel) => hexdec($channel) / 255, str_split(substr($hex, 1), 2));
        $linear = array_map(fn($value) => $value <= 0.04045 ? $value / 12.92 : (($value + 0.055) / 1.055) ** 2.4, $rgb);
        return 0.2126 * $linear[0] + 0.7152 * $linear[1] + 0.0722 * $linear[2];
    }

    public function test_new_palettes_are_available_and_readable_in_both_modes(): void
    {
        $user = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);
        $catalog = $this->actingAs($user)->getJson('/api/user/themes')->assertOk()->json('theme_catalog');

        foreach (['Gothic', 'Vampire', 'Love'] as $name) {
            $theme = Theme::whereNull('user_id')->where('name', $name)->sole();
            if ($name === 'Love') {
                $this->assertNull($theme->special_key);
                $this->assertSame('free', $theme->access_tier);
            } else {
                $this->assertSame(strtolower($name), $theme->special_key);
                $this->assertSame('individual', $theme->access_tier);
                DB::table('cosmetic_owned_items')->insert(['user_id'=>$user->id,'item_key'=>'theme:'.$theme->id,'created_at'=>now(),'updated_at'=>now()]);
            }
            $this->assertContains($theme->id, array_column($catalog, 'id'));

            foreach (['light', 'dark'] as $mode) {
                $palette = $theme->{$mode.'_colors'};
                $this->assertSame(['primary','background','surface','text','accent'], array_keys($palette));
                foreach ($palette as $color) {
                    $this->assertMatchesRegularExpression('/^#[0-9a-fA-F]{6}$/', $color);
                }
                foreach (['text','primary'] as $foreground) {
                    foreach (['background','surface'] as $background) {
                        $a = $this->luminance($palette[$foreground]);
                        $b = $this->luminance($palette[$background]);
                        $this->assertGreaterThanOrEqual(4.5, (max($a, $b) + 0.05) / (min($a, $b) + 0.05), "$name $mode $foreground on $background");
                    }
                }
                $this->patchJson('/api/user/settings/theme', ['theme_id' => $theme->id, 'theme_mode' => $mode])
                    ->assertOk()->assertJsonPath('theme_id', $theme->id)->assertJsonPath('theme_mode', $mode);
                $this->getJson('/api/user')->assertOk()->assertJsonPath('appearance.theme.id', $theme->id)->assertJsonPath('appearance.mode', $mode);
            }
        }
    }
}
