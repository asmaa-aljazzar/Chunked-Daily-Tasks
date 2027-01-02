<?php

namespace Tests\Feature;

use App\Models\Decoration;
use App\Models\Theme;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PixelNightAppearanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_pixel_night_theme_and_decoration_can_be_selected_independently(): void
    {
        $user = User::factory()->create(['role'=>'user']);
        $theme = Theme::whereNull('user_id')->where('name','Pixel Night')->sole();
        $decoration = Decoration::whereNull('user_id')->where('name','Pixel Night')->sole();
        $this->assertContains('pixel-night', Decoration::MOTIFS);
        $this->assertSame($theme->id, $decoration->theme_id);
        $this->assertNull($decoration->season);
        $this->assertNotSame($theme->light_colors['background'], $theme->dark_colors['background']);
        $this->actingAs($user)->getJson('/api/user/themes')->assertOk()->assertJsonFragment(['id'=>$theme->id,'name'=>'Pixel Night']);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$theme->id])->assertOk()->assertJsonPath('theme_id',$theme->id);
        $this->getJson('/api/decorations')->assertOk()->assertJsonFragment(['id'=>$decoration->id,'motif'=>'pixel-night']);
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$decoration->id,'cover_backdrop'=>true])->assertOk()->assertJsonPath('selected_id',$decoration->id)->assertJsonPath('cover_backdrop',true);
        $this->patchJson('/api/decorations/preference',['cover_backdrop'=>false])->assertOk()->assertJsonPath('cover_backdrop',false);
        $this->getJson('/api/user/themes')->assertOk()->assertJsonPath('theme_id',$theme->id);
    }
}
