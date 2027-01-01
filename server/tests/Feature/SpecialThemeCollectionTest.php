<?php
namespace Tests\Feature;

use App\Models\Decoration;
use App\Models\Theme;
use App\Models\Plan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SpecialThemeCollectionTest extends TestCase {
    use RefreshDatabase;

    private function subscription(User $user) {
        $plan=Plan::create(['name'=>'Premium','price'=>5,'currency'=>'USD','billing_interval'=>'month','is_active'=>true]);
        return $user->subscriptions()->forceCreate(['plan_id'=>$plan->id,'status'=>'active','ends_at'=>now()->addMonth()]);
    }

    public function test_special_collections_require_individual_ownership_and_keep_it_after_premium_ends(): void {
        $this->freezeTime();
        $user=User::factory()->create(['role'=>'user']);
        $theme=Theme::where('special_key','daytime')->firstOrFail();
        $this->assertCount(5,Theme::whereNotNull('special_key')->get());
        $this->actingAs($user)->getJson('/api/user/themes')->assertOk()->assertJsonFragment(['special_key'=>'daytime','price_minor'=>1699,'unlocked'=>false]);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$theme->id])->assertForbidden();
        $subscription=$this->subscription($user);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$theme->id])->assertForbidden();
        $this->assertSame(1699,Theme::individualItem('theme:'.$theme->id,$user)['stripe_amount']);
        DB::table('cosmetic_owned_items')->insert(['user_id'=>$user->id,'item_key'=>'theme:'.$theme->id,'created_at'=>now(),'updated_at'=>now()]);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$theme->id])->assertOk()->assertJsonPath('theme_id',$theme->id);
        $this->getJson('/api/user')->assertOk()->assertJsonPath('appearance.theme.special_key','daytime');
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('special_decoration_enabled',true);
        $this->patchJson('/api/decorations/preference',['special_decoration_enabled'=>false])->assertOk()->assertJsonPath('special_decoration_enabled',false);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$theme->id])->assertOk();
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('special_decoration_enabled',true);
        $subscription->forceFill(['status'=>'expired','ends_at'=>now()->subDay()])->save();
        $this->getJson('/api/user/themes')->assertOk()->assertJsonPath('theme_id',$theme->id)->assertJsonFragment(['special_key'=>'daytime','owned'=>true,'unlocked'=>true]);
        $other=User::factory()->create(['role'=>'user']);
        $this->actingAs($other)->patchJson('/api/user/settings/theme',['theme_id'=>$theme->id])->assertForbidden();
    }

    public function test_purchased_collection_theme_and_decoration_can_be_chosen_independently(): void {
        $user=User::factory()->create(['role'=>'user']);
        $gothic=Theme::where('special_key','gothic')->firstOrFail();
        $ocean=Theme::where('special_key','ocean-tides')->firstOrFail();
        $this->actingAs($user)->patchJson('/api/decorations/preference',['special_decoration_theme_id'=>$gothic->id])->assertForbidden();
        foreach ([$gothic,$ocean] as $theme) DB::table('cosmetic_owned_items')->insert(['user_id'=>$user->id,'item_key'=>'theme:'.$theme->id,'created_at'=>now(),'updated_at'=>now()]);
        $this->patchJson('/api/decorations/preference',['special_decoration_theme_id'=>$gothic->id])->assertOk()->assertJsonPath('special_decoration_theme.id',$gothic->id);
        $this->getJson('/api/user/themes')->assertOk()->assertJsonPath('theme_id',null);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$ocean->id,'collection_decoration'=>false])->assertOk()->assertJsonPath('theme_id',$ocean->id);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('special_decoration_theme.id',$gothic->id)->assertJsonPath('special_decoration_enabled',true);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$ocean->id,'collection_decoration'=>true])->assertOk();
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('special_decoration_theme.id',$ocean->id)->assertJsonPath('special_decoration_enabled',true);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$ocean->id,'collection_decoration'=>false])->assertOk();
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('special_decoration_enabled',false);
        $this->patchJson('/api/decorations/preference',['special_decoration_theme_id'=>$gothic->id])->assertOk();
        $this->patchJson('/api/decorations/preference',['mode'=>'off'])->assertOk()->assertJsonPath('special_decoration_enabled',false)->assertJsonPath('special_decoration_theme_id',null);
    }

    public function test_custom_premium_decorations_are_hidden_and_restored_on_renewal(): void {
        $this->freezeTime();
        $user=User::factory()->create(['role'=>'user']);
        $subscription=$this->subscription($user);
        $created=$this->actingAs($user)->postJson('/api/decorations',['name'=>'Private forest','motif'=>'leaves','frame'=>'orbit','primary_color'=>'#48705a','secondary_color'=>'#caad72'])->assertSuccessful()->json('decoration.id');
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$created])->assertOk()->assertJsonPath('active.id',$created);
        $subscription->forceFill(['status'=>'expired','ends_at'=>now()->subDay()])->save();
        $this->getJson('/api/decorations')->assertOk()->assertJsonCount(0,'custom')->assertJsonPath('active',null);
        $this->assertDatabaseHas('decorations',['id'=>$created,'user_id'=>$user->id]);
        $this->assertDatabaseHas('user_settings',['user_id'=>$user->id,'decoration_id'=>$created]);
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$created])->assertForbidden();
        $subscription->forceFill(['status'=>'active','ends_at'=>now()->addMonth()])->save();
        $this->getJson('/api/decorations')->assertOk()->assertJsonCount(1,'custom')->assertJsonPath('active.id',$created);
    }
}
