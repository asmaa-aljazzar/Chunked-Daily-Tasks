<?php

namespace Tests\Feature;

use App\Models\Decoration;
use App\Models\Plan;
use App\Models\Theme;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SeasonalThemeCatalogTest extends TestCase
{
    use RefreshDatabase;
    private function member(): User
    {
        $user=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $user->settings()->firstOrCreate([])->forceFill(['timezone'=>'Asia/Amman','birthday'=>'06-12'])->save();
        return $user;
    }
    private function grantPremium(User $user): void {
        $plan=Plan::create(['name'=>'Seasonal membership','price'=>5,'currency'=>'USD','billing_interval'=>'month','is_active'=>true]);
        $user->subscriptions()->forceCreate(['plan_id'=>$plan->id,'status'=>'active','ends_at'=>now()->addYear()]);
    }
    private function theme(string $name): Theme { return Theme::whereNull('user_id')->where('name',$name)->firstOrFail(); }
    private function catalog(): array {return $this->getJson('/api/user/themes')->assertOk()->json('theme_catalog');}
    private function row(array $catalog,int $id): ?array { return collect($catalog)->firstWhere('id',$id); }

    public function test_linked_seasonal_theme_visibility_tracks_local_collection_dates_and_never_erases_choice(): void
    {
        $user=$this->member();
        $winter=$this->theme('Glacier light');$spring=$this->theme('Spring garden');$newYear=$this->theme('New Year celebration');
        $this->travelTo(CarbonImmutable::parse('2026-12-29T12:00:00+03:00'));
        $this->actingAs($user);
        $catalog=$this->catalog();
        $this->assertNotNull($this->row($catalog,$winter->id));
        $this->assertNull($this->row($catalog,$spring->id));
        $this->assertNull($this->row($catalog,$newYear->id));
        $this->assertSame('premium',$this->row($catalog,$winter->id)['tier']);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$winter->id])->assertForbidden();
        $this->grantPremium($user);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$winter->id])->assertOk()->assertJsonPath('theme_id',$winter->id);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$spring->id])->assertUnprocessable();
        $this->travelTo(CarbonImmutable::parse('2026-12-31T12:00:00+03:00'));
        $this->assertNotNull($this->row($this->catalog(),$newYear->id));
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$newYear->id])->assertOk()->assertJsonPath('theme_id',$newYear->id);
        $this->travelTo(CarbonImmutable::parse('2027-01-03T12:00:00+03:00'));
        $this->getJson('/api/user/themes')->assertOk()->assertJsonPath('theme_id',$winter->id);
        $this->getJson('/api/user')->assertOk()->assertJsonPath('appearance.theme.id',$winter->id);
        $this->assertDatabaseHas('user_settings',['user_id'=>$user->id,'theme_id'=>$newYear->id]);
        $this->assertNull($this->row($this->catalog(),$newYear->id));
    }

    public function test_birthday_theme_restores_last_valid_choice_and_explicit_default_clears_it(): void
    {
        $user=$this->member(); $winter=$this->theme('Glacier light'); $birthday=$this->theme('Birthday celebration');
        $this->travelTo(CarbonImmutable::parse('2026-12-29T12:00:00+03:00'));
        $user->settings()->first()->forceFill(['birthday'=>'12-29'])->save();
        $this->grantPremium($user);
        $this->actingAs($user)->patchJson('/api/user/settings/theme',['theme_id'=>$winter->id,'theme_mode'=>'dark'])->assertOk();
        $this->patchJson('/api/user/birthday',['mode'=>true,'dismiss_greeting'=>true])->assertOk();
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$birthday->id])->assertOk()->assertJsonPath('theme_id',$birthday->id);
        $this->patchJson('/api/user/birthday',['mode'=>false])->assertOk();
        $this->getJson('/api/user/themes')->assertOk()->assertJsonPath('theme_id',$winter->id)->assertJsonPath('theme_mode','dark');
        $this->getJson('/api/user')->assertOk()->assertJsonPath('appearance.theme.id',$winter->id);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>null])->assertOk()->assertJsonPath('theme_id',null);
        $this->assertDatabaseHas('user_settings',['user_id'=>$user->id,'theme_id'=>null,'theme_fallback_id'=>null]);
    }

    public function test_inactive_custom_event_and_birthday_theme_wait_until_eligible(): void
    {
        $user=$this->member();$ramadan=$this->theme('Ramadan evening');$birthday=$this->theme('Birthday celebration');
        $this->travelTo(CarbonImmutable::parse('2027-02-09T12:00:00+03:00'));
        $this->actingAs($user);
        $this->assertNull($this->row($this->catalog(),$ramadan->id));
        Decoration::where('theme_id',$ramadan->id)->update(['starts_on'=>'2027-02-10','ends_on'=>'2027-03-10','is_active'=>true]);
        $this->assertNull($this->row($this->catalog(),$ramadan->id));
        $this->travelTo(CarbonImmutable::parse('2027-02-10T12:00:00+03:00'));
        $this->assertNotNull($this->row($this->catalog(),$ramadan->id));
        $this->travelTo(CarbonImmutable::parse('2027-06-12T12:00:00+03:00'));
        $this->assertNull($this->row($this->catalog(),$birthday->id));
        $this->patchJson('/api/user/birthday',['mode'=>true,'dismiss_greeting'=>true])->assertOk();
        $this->assertNotNull($this->row($this->catalog(),$birthday->id));
        $this->travelTo(CarbonImmutable::parse('2027-06-13T12:00:00+03:00'));
        $this->assertNull($this->row($this->catalog(),$birthday->id));
    }

    public function test_new_year_theme_is_free_and_all_four_seasons_are_premium(): void
    {
        $user=$this->member();
        $this->travelTo(CarbonImmutable::parse('2026-12-31T12:00:00+03:00'));
        $newYear=$this->theme('New Year celebration');
        $this->actingAs($user)->patchJson('/api/user/settings/theme',['theme_id'=>$newYear->id])->assertOk();
        $winter=$this->theme('Glacier light');
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$winter->id])->assertForbidden();
        foreach(['Glacier light','Spring garden','Sunny seaside','Autumn woodland'] as $name) $this->assertSame('premium',$this->theme($name)->access_tier);
        $this->assertSame('free',$newYear->access_tier);
        $offer=collect($this->getJson('/api/decorations')->assertOk()->json('event_invitations'))->firstWhere('decoration.season','winter');
        $this->assertNull($offer['theme']);
        $this->assertSame('premium',$offer['locked_theme']['access_tier']);
    }

    public function test_paid_theme_previews_are_visible_but_independent_ownership_is_required(): void
    {
        $user=$this->member();$other=$this->member();
        $individual=$this->theme('Twilight aurora');$premium=$this->theme('Quiet forest');
        $this->actingAs($user);
        $row=$this->row($this->catalog(),$individual->id);
        $this->assertSame('individual',$row['tier']);$this->assertFalse($row['unlocked']);
        $this->assertSame(175,$row['price_minor']);$this->assertSame('USD',$row['currency']);
        $this->assertSame(175,Theme::individualItem('theme:'.$individual->id,$user)['stripe_amount']);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$individual->id])->assertForbidden();
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$premium->id])->assertForbidden();
        $this->assertNull($this->row($this->getJson('/api/user/themes')->json('themes'),$individual->id));
        $plan=Plan::create(['name'=>'Theme Premium','price'=>5,'currency'=>'USD','billing_interval'=>'month','is_active'=>true]);
        $user->subscriptions()->forceCreate(['plan_id'=>$plan->id,'status'=>'active','ends_at'=>now()->addMonth()]);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$premium->id])->assertOk();
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$individual->id])->assertForbidden();
        DB::table('cosmetic_owned_items')->insert(['user_id'=>$user->id,'item_key'=>'theme:'.$individual->id,'created_at'=>now(),'updated_at'=>now()]);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$individual->id])->assertOk()->assertJsonPath('theme_id',$individual->id);
        $this->assertTrue($this->row($this->catalog(),$individual->id)['owned']);
        $user->subscriptions()->update(['status'=>'expired']);
        $individual->update(['access_tier'=>'premium','price_minor'=>null,'is_premium'=>true]);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$individual->id])->assertOk()->assertJsonPath('theme_id',$individual->id);
        $this->assertTrue($this->row($this->catalog(),$individual->id)['owned']);
        $this->actingAs($other)->patchJson('/api/user/settings/theme',['theme_id'=>$individual->id])->assertForbidden();
        $individual->update(['is_active'=>false]);
        $this->assertNull(Theme::individualItem('theme:'.$individual->id,$user));
        $this->actingAs($user)->getJson('/api/user')->assertOk()->assertJsonPath('appearance.theme',null);
        $this->assertDatabaseHas('user_settings',['user_id'=>$user->id,'theme_id'=>$individual->id]);
    }

    public function test_permanently_owned_seasonal_theme_remains_usable_after_its_offer_ends(): void
    {
        $owner=$this->member();$other=$this->member();$spring=$this->theme('Spring garden');
        $spring->update(['access_tier'=>'individual','price_minor'=>175]);
        $this->travelTo(CarbonImmutable::parse('2027-03-01T12:00:00+03:00'));
        $this->assertSame(175,Theme::individualItem('theme:'.$spring->id,$owner)['stripe_amount']);
        DB::table('cosmetic_owned_items')->insert(['user_id'=>$owner->id,'item_key'=>'theme:'.$spring->id,'created_at'=>now(),'updated_at'=>now()]);
        $this->actingAs($owner)->patchJson('/api/user/settings/theme',['theme_id'=>$spring->id])->assertOk()->assertJsonPath('theme_id',$spring->id);
        $this->travelTo(CarbonImmutable::parse('2027-06-01T12:00:00+03:00'));
        $this->getJson('/api/user/themes')->assertOk()->assertJsonPath('theme_id',$spring->id);
        $this->assertTrue($this->row($this->catalog(),$spring->id)['owned']);
        $this->getJson('/api/user')->assertOk()->assertJsonPath('appearance.theme.id',$spring->id);
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$spring->id])->assertOk()->assertJsonPath('theme_id',$spring->id);
        $this->actingAs($other);
        $this->assertNull($this->row($this->catalog(),$spring->id));
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$spring->id])->assertUnprocessable();
        $this->assertNull(Theme::individualItem('theme:'.$spring->id,$other));
        $spring->update(['is_active'=>false]);
        $this->actingAs($owner)->getJson('/api/user/themes')->assertOk()->assertJsonPath('theme_id',null);
        $this->assertNull($this->row($this->catalog(),$spring->id));
        $this->assertDatabaseHas('user_settings',['user_id'=>$owner->id,'theme_id'=>$spring->id]);
    }

    public function test_admin_configures_individual_prices_and_can_access_offseason_catalog(): void
    {
        $admin=User::factory()->create(['role'=>'admin','email_verified_at'=>now()]);$theme=$this->theme('Spring garden');
        $this->travelTo(CarbonImmutable::parse('2027-01-20T12:00:00+03:00'));
        $this->actingAs($admin)->getJson('/api/admin/themes?search=Spring%20garden')->assertOk()->assertJsonPath('data.0.id',$theme->id);
        $this->patchJson('/api/admin/themes/'.$theme->id,['access_tier'=>'individual'])->assertUnprocessable()->assertJsonValidationErrors('price_minor');
        $this->patchJson('/api/admin/themes/'.$theme->id,['access_tier'=>'individual','price_minor'=>250])->assertOk()->assertJsonPath('price_minor',250);
        $this->getJson('/api/admin/themes?tier=individual&search=Spring%20garden')->assertOk()->assertJsonPath('data.0.access_tier','individual');
        $user=$this->member();
        $this->assertNull(Theme::individualItem('theme:'.$theme->id,$user));
        $this->travelTo(CarbonImmutable::parse('2027-03-01T12:00:00+03:00'));
        $this->assertSame(250,Theme::individualItem('theme:'.$theme->id,$user)['stripe_amount']);
        $this->patchJson('/api/admin/themes/'.$theme->id,['access_tier'=>'all'])->assertOk()->assertJsonPath('price_minor',null);
    }
}
