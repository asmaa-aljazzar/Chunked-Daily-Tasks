<?php
namespace Tests\Feature;

use App\Models\User;
use App\Support\AppearanceTesting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class BetaTestAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_beta_access_persists_per_eligible_account_and_never_creates_subscription(): void
    {
        $tester=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $other=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $this->app['env']='local';
        config(['app.debug'=>true,'app.appearance_testing'=>true,'sanctum.stateful'=>['localhost']]);
        $this->actingAs($tester)->withHeaders(['Origin'=>'http://localhost'])->withSession([])
            ->withCredentials()->withCookie(config('session.cookie'),session()->getId())->withHeader('X-CSRF-TOKEN',session()->token());
        $this->getJson('/api/user')->assertOk()->assertJsonPath('is_premium',false)->assertJsonPath('beta_test_access',false);
        $this->getJson('/api/insights')->assertForbidden();
        $this->patchJson('/api/user/appearance-testing',['enabled'=>true])->assertOk()
            ->assertJsonPath('beta_test_access',true)->assertJsonPath('usage.limit',50);
        $this->getJson('/api/user')->assertOk()->assertJsonPath('is_premium',false)->assertJsonPath('beta_test_access',true);
        $this->getJson('/api/insights')->assertOk();
        $this->getJson('/api/focus-rooms/capabilities')->assertOk()->assertJsonPath('entitlements.rooms.create',true)
            ->assertJsonPath('entitlements.camera.custom_backgrounds',true)->assertJsonPath('entitlements.watch.playlists',true);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('card_transparency_allowed',true);
        $this->assertFalse($tester->hasPremiumSubscription());
        $this->assertDatabaseMissing('subscriptions',['user_id'=>$tester->id]);
        $this->assertDatabaseMissing('cosmetic_owned_items',['user_id'=>$tester->id]);
        $originalSession=session()->getId();
        $originalCsrf=session()->token();
        $this->withCookie(config('session.cookie'),str_repeat('a',40))
            ->getJson('/api/user')->assertOk()->assertJsonPath('beta_test_access',true);
        $this->withCookie(config('session.cookie'),$originalSession)->withHeader('X-CSRF-TOKEN',$originalCsrf);
        $this->actingAs($other)->getJson('/api/user')->assertOk()->assertJsonPath('beta_test_access',false);
        $this->actingAs($tester)->patchJson('/api/user/appearance-testing',['enabled'=>false])->assertOk()->assertJsonPath('beta_test_access',false)
            ->assertJsonPath('usage.limit',5);
        $this->assertDatabaseHas('user_settings',['user_id'=>$tester->id,'beta_testing_enabled'=>false]);
        $this->withCookie(config('session.cookie'),str_repeat('b',40))->getJson('/api/user')->assertOk()->assertJsonPath('beta_test_access',false);
        $this->getJson('/api/insights')->assertForbidden();
        $this->getJson('/api/focus-rooms/capabilities')->assertOk()->assertJsonPath('entitlements.rooms.create',false);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('card_transparency_allowed',false);
    }

    public function test_only_explicit_staging_allowlist_and_never_production_can_enable_beta(): void
    {
        $user=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $this->app['env']='staging';
        config(['app.debug'=>false,'app.appearance_testing'=>true,'app.beta_testing'=>false,'app.beta_testing_user_ids'=>(string)$user->id,'sanctum.stateful'=>['localhost']]);
        $this->actingAs($user)->withHeaders(['Origin'=>'http://localhost'])->withSession([])
            ->withCredentials()->withCookie(config('session.cookie'),session()->getId())->withHeader('X-CSRF-TOKEN',session()->token());
        $this->patchJson('/api/user/appearance-testing',['enabled'=>true])->assertForbidden();
        config(['app.beta_testing'=>true,'app.beta_testing_user_ids'=>'']);
        $this->patchJson('/api/user/appearance-testing',['enabled'=>true])->assertForbidden();
        config(['app.beta_testing_user_ids'=>(string)$user->id]);
        $this->patchJson('/api/user/appearance-testing',['enabled'=>true])->assertOk()->assertJsonPath('beta_test_access',true);
        $this->app['env']='production';
        config(['app.debug'=>true]);
        $this->getJson('/api/user')->assertOk()->assertJsonPath('beta_test_access',false)->assertJsonPath('is_premium',false);
        $this->patchJson('/api/user/appearance-testing',['enabled'=>true])->assertForbidden();
    }
}
