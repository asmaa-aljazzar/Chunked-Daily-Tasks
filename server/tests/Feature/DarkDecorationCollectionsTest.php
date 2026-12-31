<?php

namespace Tests\Feature;

use App\Models\Decoration;
use App\Models\Plan;
use App\Models\Theme;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DarkDecorationCollectionsTest extends TestCase
{
    use RefreshDatabase;

    public function test_dark_collections_are_permanent_individual_bundles_not_duplicate_free_decorations(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        foreach (['gothic' => 'Gothic', 'vampire' => 'Vampire'] as $motif => $name) {
            $item = Decoration::whereNull('user_id')->where('name', $name)->sole();
            $theme = Theme::findOrFail($item->theme_id);
            $this->assertContains($motif, Decoration::MOTIFS);
            $this->assertNull($item->season);
            $this->assertFalse($item->is_active);
            $this->assertSame($name, $theme->name);
            $this->assertSame($motif, $theme->special_key);
            $this->assertSame('individual', $theme->access_tier);
            $catalog = $this->actingAs($user)->getJson('/api/user/themes')->assertOk();
            $catalog->assertJsonFragment(['special_key' => $motif, 'price_minor' => 249, 'unlocked' => false]);
            $this->assertNotContains($theme->id, array_column($catalog->json('themes'), 'id'));
            $this->assertNotContains($item->id, array_column($this->getJson('/api/decorations')->assertOk()->json('presets'), 'id'));

            $this->patchJson('/api/decorations/preference', ['mode'=>'manual', 'selected_id'=>$item->id])->assertForbidden();
            $this->patchJson('/api/user/settings/theme', ['theme_id'=>$theme->id])->assertForbidden();
            $this->assertSame(249, Theme::individualItem('theme:'.$theme->id, $user)['stripe_amount']);
            $this->assertNull(Decoration::individualItem('decoration:'.$item->id, $user));
            DB::table('cosmetic_owned_items')->insert([
                'user_id'=>$user->id, 'item_key'=>'theme:'.$theme->id, 'created_at'=>now(), 'updated_at'=>now(),
            ]);
            $this->patchJson('/api/user/settings/theme', ['theme_id'=>$theme->id])->assertOk()->assertJsonPath('theme_id',$theme->id);
            $this->getJson('/api/user')->assertOk()->assertJsonPath('appearance.theme.special_key',$motif);
            $this->getJson('/api/decorations')->assertOk()->assertJsonPath('special_decoration_enabled',true);
            $this->patchJson('/api/decorations/preference',['special_decoration_enabled'=>false])->assertOk()->assertJsonPath('special_decoration_enabled',false);
            $this->getJson('/api/user/themes')->assertOk()->assertJsonFragment(['special_key'=>$motif,'owned'=>true,'unlocked'=>true]);
        }
    }

    public function test_premium_alone_does_not_unlock_dark_collections(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $plan = Plan::create(['name'=>'Test premium', 'price'=>5, 'currency'=>'USD', 'billing_interval'=>'month', 'is_active'=>true]);
        $user->subscriptions()->forceCreate(['plan_id'=>$plan->id, 'status'=>'active', 'ends_at'=>now()->addMonth()]);
        foreach (Theme::whereIn('special_key',['gothic','vampire'])->get() as $theme) {
            $this->actingAs($user)->patchJson('/api/user/settings/theme',['theme_id'=>$theme->id])->assertForbidden();
        }
    }
}
