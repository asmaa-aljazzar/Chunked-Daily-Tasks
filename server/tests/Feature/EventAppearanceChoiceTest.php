<?php
namespace Tests\Feature;

use App\Models\Decoration;
use App\Models\Theme;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventAppearanceChoiceTest extends TestCase
{
    use RefreshDatabase;

    private function account(): array
    {
        $user=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $palette=['primary'=>'#406758','background'=>'#eef4ea','surface'=>'#ffffff','text'=>'#142b24','accent'=>'#d6aa65'];
        $base=Theme::create(['name'=>'Regular test theme','mode'=>'light','colors'=>$palette,'light_colors'=>$palette,'dark_colors'=>$palette,'is_active'=>true,'is_premium'=>false,'access_tier'=>'free']);
        $settings=$user->settings()->firstOrCreate([]);
        $settings->forceFill(['timezone'=>'Asia/Amman','birthday'=>'12-31','theme_id'=>$base->id,'theme_mode'=>'dark','decoration_mode'=>'off',
            'sprout_style'=>['hat'=>'party','face'=>'none','outfit'=>'scarf','seasonal'=>false]])->save();
        $this->actingAs($user);
        return [$user,$base];
    }

    public function test_overlap_is_picked_once_and_only_checked_aspects_apply_then_expire(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-31T12:00:00+03:00'));
        [$user,$base]=$this->account();
        Decoration::where('name','Ramadan lanterns')->update(['starts_on'=>'2026-12-31','ends_on'=>'2027-01-02','is_active'=>true]);
        $before=$this->getJson('/api/decorations')->assertOk()->assertJsonPath('appearance.theme.id',$base->id)->assertJsonPath('active',null)->assertJsonPath('sprout_style.seasonal',false)->json();
        $offers=collect($before['event_invitations']);
        $this->assertSame(['birthday','newyear','custom','winter'],$offers->pluck('decoration.season')->all());
        $newYear=$offers->firstWhere('decoration.season','newyear');
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>$newYear['key'],'event_choices'=>['theme'=>true,'decoration'=>false,'pet'=>true]])
            ->assertOk()->assertJsonPath('appearance.theme.id',$newYear['theme']['id'])->assertJsonPath('appearance.mode','dark')
            ->assertJsonPath('active',null)->assertJsonPath('pet_motif','fireworks')->assertJsonPath('sprout_style.seasonal',true)->assertJsonCount(0,'event_invitations');
        $this->getJson('/api/user/themes')->assertOk()->assertJsonPath('theme_id',$newYear['theme']['id']);
        $this->getJson('/api/user')->assertOk()->assertJsonPath('appearance.theme.id',$newYear['theme']['id']);
        $this->assertDatabaseHas('user_settings',['user_id'=>$user->id,'theme_id'=>$base->id,'decoration_mode'=>'off']);
        $this->travelTo(CarbonImmutable::parse('2027-01-03T12:00:00+03:00'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('appearance.theme.id',$base->id)->assertJsonPath('active',null)->assertJsonPath('pet_motif',null)->assertJsonPath('sprout_style.outfit','scarf')->assertJsonPath('sprout_style.seasonal',false);
    }

    public function test_birthday_decoration_only_preserves_theme_and_wardrobe(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-31T12:00:00+03:00'));
        [$user,$base]=$this->account();
        $offer=collect($this->getJson('/api/decorations')->assertOk()->json('event_invitations'))->firstWhere('decoration.season','birthday');
        $this->assertNotNull($offer['theme']);
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>$offer['key'],'event_choices'=>['theme'=>false,'decoration'=>true,'pet'=>false]])
            ->assertOk()->assertJsonPath('active.motif','balloons')->assertJsonPath('appearance.theme.id',$base->id)
            ->assertJsonPath('pet_birthday',false)->assertJsonPath('sprout_style.seasonal',false)->assertJsonPath('sprout_style.outfit','scarf')->assertJsonPath('birthday_mode',true)->assertJsonCount(0,'event_invitations');
        $this->getJson('/api/user/birthday')->assertOk()->assertJsonPath('show_greeting',false);
        $this->travelTo(CarbonImmutable::parse('2027-01-01T12:00:00+03:00'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('active',null)->assertJsonPath('appearance.theme.id',$base->id);
    }

    public function test_can_reopen_an_overlapping_event_and_apply_all_three(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-31T12:00:00+03:00'));
        [$user,$base]=$this->account();
        $offers=collect($this->getJson('/api/decorations')->assertOk()->json('event_invitations'));
        $newYear=$offers->firstWhere('decoration.season','newyear');$birthday=$offers->firstWhere('decoration.season','birthday');
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>$newYear['key'],'event_choices'=>['theme'=>true,'decoration'=>true,'pet'=>true]])->assertOk()->assertJsonPath('appearance.theme.id',$newYear['theme']['id'])->assertJsonPath('active.motif','fireworks')->assertJsonPath('pet_motif','fireworks')->assertJsonCount(0,'event_invitations');
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>$birthday['key'],'reopen_event'=>true,'event_choices'=>['theme'=>true,'decoration'=>true,'pet'=>true]])->assertOk()->assertJsonPath('appearance.theme.id',$birthday['theme']['id'])->assertJsonPath('active.motif','balloons')->assertJsonPath('pet_birthday',true);
        $this->travelTo(CarbonImmutable::parse('2027-01-01T12:00:00+03:00'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('appearance.theme.id',$newYear['theme']['id'])->assertJsonPath('active.motif','fireworks')->assertJsonPath('pet_motif','fireworks');
        $this->travelTo(CarbonImmutable::parse('2027-01-03T12:00:00+03:00'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('appearance.theme.id',$base->id)->assertJsonPath('active',null);
    }

    public function test_declining_all_or_rejecting_invalid_event_does_not_change_preferences(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-31T12:00:00+03:00'));
        [$user,$base]=$this->account();
        $key=$this->getJson('/api/decorations')->assertOk()->json('event_invitation.key');
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>'invalid','event_choices'=>['theme'=>true,'decoration'=>true,'pet'=>true]])->assertUnprocessable();
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>$key,'event_choices'=>['theme'=>false,'decoration'=>false,'pet'=>false]])->assertOk()->assertJsonCount(0,'event_invitations')->assertJsonPath('appearance.theme.id',$base->id)->assertJsonPath('active',null)->assertJsonPath('sprout_style.seasonal',false);
        $this->getJson('/api/user/birthday')->assertOk()->assertJsonPath('show_greeting',false);
    }
}
