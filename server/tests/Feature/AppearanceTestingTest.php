<?php
namespace Tests\Feature;

use App\Models\{User,Theme,Decoration};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AppearanceTestingTest extends TestCase
{
    use RefreshDatabase;
    public function test_preview_is_local_only_and_never_grants_write_access(): void
    {
        $user=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $user->settings()->firstOrCreate([]);
        $paid=Theme::where('name','Twilight aurora')->firstOrFail();
        $water=Decoration::where('name','Flowing water')->firstOrFail();
        $this->actingAs($user)->getJson('/api/user/appearance-testing')->assertNotFound();
        $this->app['env']='local';
        config(['app.debug'=>true,'app.appearance_testing'=>true]);
        $this->getJson('/api/user')->assertOk()->assertJsonPath('appearance_testing_available',true);
        $catalog=$this->getJson('/api/user/appearance-testing')->assertOk()->json();
        $this->assertTrue(collect($catalog['themes'])->firstWhere('id',$paid->id)['unlocked']);
        $this->assertTrue(collect($catalog['decorations'])->firstWhere('id',$water->id)['unlocked']);
        $this->assertTrue(collect($catalog['themes'])->contains('name','Spring garden'));
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$paid->id])->assertForbidden();
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$water->id])->assertForbidden();
        $this->assertDatabaseMissing('cosmetic_owned_items',['user_id'=>$user->id]);
        $this->app['env']='production';
        $this->getJson('/api/user/appearance-testing')->assertNotFound();
    }
    public function test_admin_can_delete_unused_theme_but_not_a_purchased_theme(): void
    {
        $member=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $admin=User::factory()->create(['role'=>'admin','email_verified_at'=>now()]);
        $theme=Theme::where('name','Spring garden')->firstOrFail();
        $other=Theme::where('name','Twilight aurora')->firstOrFail();
        $member->settings()->firstOrCreate([])->forceFill(['theme_id'=>$theme->id])->save();
        $this->actingAs($member)->deleteJson('/api/admin/themes/'.$theme->id)->assertForbidden();
        DB::table('cosmetic_owned_items')->insert(['user_id'=>$member->id,'item_key'=>'theme:'.$other->id,'created_at'=>now(),'updated_at'=>now()]);
        $this->actingAs($admin)->deleteJson('/api/admin/themes/'.$other->id)->assertConflict();
        $this->deleteJson('/api/admin/themes/'.$theme->id)->assertNoContent();
        $this->assertDatabaseMissing('themes',['id'=>$theme->id]);
        $this->assertDatabaseHas('user_settings',['user_id'=>$member->id,'theme_id'=>null]);
    }
}
