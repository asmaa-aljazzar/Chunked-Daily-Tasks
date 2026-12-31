<?php
namespace Tests\Feature;

use App\Models\Decoration;
use App\Models\Plan;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProfileDecorationTest extends TestCase
{
    use RefreshDatabase;

    private function user(): User
    {
        $user = User::factory()->create(['role' => 'user']);
        $user->settings()->firstOrNew()->forceFill(['timezone' => 'Asia/Amman', 'birthday_mode' => true, 'birthday' => '06-12'])->save();
        return $user;
    }

    public function test_annual_events_and_birthdays_use_the_local_date(): void
    {
        $user = $this->user();
        $this->travelTo(CarbonImmutable::parse('2026-12-28T12:00:00+03:00'));
        $winter=$this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('active',null)->assertJsonPath('event_invitation.decoration.motif','snow')->json('event_invitation.key');
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>$winter,'event_choices'=>['theme'=>false,'decoration'=>true,'pet'=>false]])->assertOk()->assertJsonPath('active.motif','snow');
        $this->travelTo(CarbonImmutable::parse('2026-12-31T12:00:00+03:00'));
        $newYear=$this->getJson('/api/decorations')->assertOk()->assertJsonPath('active.motif','snow')->assertJsonPath('event_invitation.decoration.motif','fireworks')->json('event_invitation.key');
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>$newYear,'event_choices'=>['theme'=>false,'decoration'=>true,'pet'=>false]])->assertOk()->assertJsonPath('active.motif','fireworks');
        $this->travelTo(CarbonImmutable::parse('2027-01-03T12:00:00+03:00'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('active.motif', 'snow');
        $this->travelTo(CarbonImmutable::parse('2027-06-12T12:00:00+03:00'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('active',null)->assertJsonPath('event_invitation.decoration.motif','balloons');
        $this->patchJson('/api/user/birthday',['mode'=>true,'dismiss_greeting'=>true])->assertOk();
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('active.motif', 'balloons');
    }

    public function test_scheduled_ramadan_collection_is_only_available_during_admin_dates(): void
    {
        $user = $this->user();
        $event = Decoration::where('name', 'Ramadan lanterns')->firstOrFail();
        $event->update(['starts_on' => '2027-02-10', 'ends_on' => '2027-03-10', 'is_active' => true]);
        $this->travelTo(CarbonImmutable::parse('2027-02-09T12:00:00+03:00'));
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('active',null)->assertJsonPath('event_invitation.decoration.motif','snow');
        $this->patchJson('/api/decorations/preference', ['selected_id' => $event->id, 'mode' => 'manual'])->assertForbidden();
        $this->travelTo(CarbonImmutable::parse('2027-02-10T12:00:00+03:00'));
        $ramadan=$this->getJson('/api/decorations')->assertOk()->assertJsonPath('event_invitation.decoration.motif','lanterns')->json('event_invitation.key');
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>$ramadan,'event_choices'=>['theme'=>false,'decoration'=>true,'pet'=>false]])->assertOk()->assertJsonPath('active.motif','lanterns');
        $this->travelTo(CarbonImmutable::parse('2027-03-11T12:00:00+03:00'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('active',null)->assertJsonPath('event_invitation.decoration.motif','petals');
    }

    public function test_workspace_edge_setting_is_independent_and_saved_per_user(): void
    {
        $user = $this->user();
        $other = $this->user();
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('workspace_edges', true);
        $this->patchJson('/api/decorations/preference', ['workspace_edges' => false])->assertOk()->assertJsonPath('workspace_edges', false)->assertJsonPath('mode', 'auto');
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('workspace_edges', false);
        $this->actingAs($other)->getJson('/api/decorations')->assertOk()->assertJsonPath('workspace_edges', true);
        $this->patchJson('/api/decorations/preference', ['workspace_edges' => 'not-a-boolean'])->assertUnprocessable();
    }

    public function test_real_motion_is_an_independent_optional_setting(): void
    {
        $user = $this->user();
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('real_motion',false)->assertJsonPath('workspace_edges',true);
        $this->patchJson('/api/decorations/preference',['real_motion'=>true])->assertOk()->assertJsonPath('real_motion',true)->assertJsonPath('workspace_edges',true);
        $this->patchJson('/api/decorations/preference',['workspace_edges'=>false])->assertOk()->assertJsonPath('real_motion',true)->assertJsonPath('workspace_edges',false);
        $this->patchJson('/api/decorations/preference',['real_motion'=>false])->assertOk()->assertJsonPath('real_motion',false)->assertJsonPath('workspace_edges',false);
    }

    public function test_falling_style_is_validated_and_persisted_independently(): void
    {
        $user = $this->user();
        $other = $this->user();
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('falling_style','burst');
        $this->patchJson('/api/decorations/preference',['falling_style'=>'continuous'])->assertOk()->assertJsonPath('falling_style','continuous')->assertJsonPath('motion','subtle')->assertJsonPath('workspace_edges',true);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('falling_style','continuous');
        $this->patchJson('/api/decorations/preference',['falling_style'=>'invalid'])->assertUnprocessable();
        $this->actingAs($other)->getJson('/api/decorations')->assertOk()->assertJsonPath('falling_style','burst');
        $this->actingAs($user)->patchJson('/api/decorations/preference',['falling_style'=>'burst'])->assertOk()->assertJsonPath('falling_style','burst');
    }

    public function test_free_sprout_wardrobe_is_saved_per_account_and_rejects_unknown_items(): void
    {
        $user=$this->user();
        $other=$this->user();
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('sprout_style.seasonal', true)->assertJsonPath('sprout_style.hat','none');
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'beanie','outfit'=>'scarf','seasonal'=>false]])->assertOk()->assertJsonPath('sprout_style.hat','beanie')->assertJsonPath('sprout_style.outfit','scarf')->assertJsonPath('sprout_style.seasonal',false);
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['face'=>'sunglasses']])->assertOk()->assertJsonPath('sprout_style.hat','beanie')->assertJsonPath('sprout_style.face','sunglasses');
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'unknown']])->assertUnprocessable();
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['price'=>0]])->assertUnprocessable();
        $this->getJson('/api/user')->assertOk()->assertJsonPath('sprout_style.outfit','scarf')->assertJsonPath('sprout_style.seasonal',false);
        $this->actingAs($other)->getJson('/api/decorations')->assertOk()->assertJsonPath('sprout_style.hat','none')->assertJsonPath('sprout_style.seasonal',true);
    }

    public function test_pet_items_enforce_premium_and_independent_ownership(): void
    {
        $user=$this->user();$other=$this->user();
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('sprout_catalog.hat.crown.tier','premium')->assertJsonPath('sprout_catalog.hat.crown.unlocked',false)->assertJsonPath('sprout_catalog.hat.explorer.tier','individual');
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'crown']])->assertForbidden();
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'explorer']])->assertForbidden();
        \Illuminate\Support\Facades\DB::table('cosmetic_owned_items')->insert(['user_id'=>$user->id,'item_key'=>'hat:explorer','created_at'=>now(),'updated_at'=>now()]);
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'explorer','seasonal'=>false]])->assertOk()->assertJsonPath('sprout_catalog.hat.explorer.owned',true)->assertJsonPath('sprout_style.hat','explorer');
        $this->actingAs($other)->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'explorer']])->assertForbidden();
        $plan=Plan::create(['name'=>'Premium','price'=>5,'currency'=>'JOD','billing_interval'=>'month','is_active'=>true,'features'=>['decorations'=>['sprout_accessories'=>false]]]);
        $subscription=$user->subscriptions()->forceCreate(['plan_id'=>$plan->id,'status'=>'active','ends_at'=>now()->addMonth()]);
        $this->actingAs($user)->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'crown']])->assertForbidden();
        $plan->update(['features'=>['decorations'=>['sprout_accessories'=>true]]]);
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'crown']])->assertOk()->assertJsonPath('sprout_style.hat','crown');
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['outfit'=>'bowtie']])->assertForbidden(); // Premium is not individual ownership.
        $subscription->forceFill(['status'=>'expired','ends_at'=>now()->subDay()])->save();
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('sprout_style.hat','none')->assertJsonPath('sprout_catalog.hat.explorer.unlocked',true)->assertJsonPath('sprout_catalog.hat.explorer.price_minor',175)->assertJsonPath('sprout_catalog.hat.explorer.currency','USD');
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'explorer']])->assertOk()->assertJsonPath('sprout_style.hat','explorer');
    }

    public function test_animation_toggle_respects_paid_plan_entitlement(): void
    {
        $user = $this->user();
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('frame_animated', false)->assertJsonPath('animated_frame_allowed', false);
        $this->patchJson('/api/decorations/preference', ['frame_animated' => true])->assertForbidden();
        $plan = Plan::create(['name'=>'Premium', 'price'=>5, 'currency'=>'JOD', 'billing_interval'=>'month', 'is_active'=>true, 'features'=>['decorations'=>['animated_frame'=>false]]]);
        $user->subscriptions()->forceCreate(['plan_id'=>$plan->id,'status'=>'active','ends_at'=>now()->addMonth()]);
        $this->patchJson('/api/decorations/preference', ['frame_animated'=>true])->assertForbidden();
        $plan->update(['features'=>['decorations'=>['animated_frame'=>true]]]);
        $this->patchJson('/api/decorations/preference', ['frame_animated'=>true])->assertOk()->assertJsonPath('frame_animated',true);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('frame_animated',true);
        $this->patchJson('/api/decorations/preference', ['frame_animated'=>false])->assertOk()->assertJsonPath('frame_animated',false);
        $this->patchJson('/api/decorations/preference', ['frame_animated'=>true])->assertOk();
        $plan->update(['features'=>['decorations'=>['animated_frame'=>false]]]);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('frame_animated',false);
    }

    public function test_only_entitled_paid_members_can_create_or_select_personal_decoration(): void
    {
        $user = $this->user();
        $design = ['name'=>'Personal sky', 'motif'=>'stars', 'frame'=>'orbit', 'primary_color'=>'#223344', 'secondary_color'=>'#ccbbaa'];
        $this->actingAs($user)->postJson('/api/decorations', $design)->assertForbidden();
        $plan = Plan::create(['name'=>'Premium', 'price'=>5, 'currency'=>'JOD', 'billing_interval'=>'month', 'is_active'=>true, 'features'=>['decorations'=>['custom'=>false]]]);
        $user->subscriptions()->forceCreate(['plan_id'=>$plan->id, 'status'=>'active', 'ends_at'=>now()->addMonth()]);
        $this->postJson('/api/decorations', $design)->assertForbidden();
        $plan->update(['features'=>['decorations'=>['custom'=>true]]]);
        $id = $this->postJson('/api/decorations', $design)->assertOk()->json('decoration.id');
        $this->patchJson('/api/decorations/preference', ['selected_id'=>$id, 'mode'=>'manual'])->assertOk()->assertJsonPath('active.id', $id);
        $other = $this->user();
        $this->actingAs($other)->patchJson('/api/decorations/preference', ['selected_id'=>$id, 'mode'=>'manual'])->assertForbidden();
        $plan->update(['features'=>['decorations'=>['custom'=>false]]]);
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('active', null)->assertJsonCount(0, 'custom');
    }

    public function test_optional_backdrop_and_profile_preferences_are_independent(): void
    {
        $user=$this->user();
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('cover_backdrop',false)->assertJsonPath('profile_enabled',true);
        $this->patchJson('/api/decorations/preference',['cover_backdrop'=>true,'profile_enabled'=>false])->assertOk()->assertJsonPath('cover_backdrop',true)->assertJsonPath('profile_enabled',false)->assertJsonPath('workspace_edges',true);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('cover_backdrop',true)->assertJsonPath('profile_enabled',false);
        $this->actingAs($this->user())->getJson('/api/decorations')->assertOk()->assertJsonPath('cover_backdrop',false)->assertJsonPath('profile_enabled',true);
    }

    public function test_event_invitation_matches_current_event_and_remembers_dismissal(): void
    {
        $user=$this->user();
        $this->travelTo(CarbonImmutable::parse('2026-12-31T12:00:00+03:00'));
        $this->actingAs($user);
        $data=$this->getJson('/api/decorations')->assertOk()
            ->assertJsonPath('event_invitation.decoration.motif','fireworks')
            ->assertJsonPath('event_invitation.decoration.celebration_year',2027)
            ->assertJsonPath('event_invitation.theme.name','New Year celebration')->json();
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>'wrong'])->assertUnprocessable();
        $key=$data['event_invitation']['key'];
        $this->patchJson('/api/decorations/preference',['dismiss_event'=>$key])->assertOk()->assertJsonPath('event_invitation',null);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('event_invitation',null);
        $this->travelTo(CarbonImmutable::parse('2027-01-01T12:00:00+03:00'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('event_invitation',null)->assertJsonPath('active',null);
        $this->travelTo(CarbonImmutable::parse('2027-03-01T12:00:00+03:00'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('event_invitation.decoration.motif','petals');
    }

    public function test_eid_collections_use_admin_scheduled_dates_and_summer_is_daytime_motif(): void
    {
        $user=$this->user();
        $this->assertDatabaseHas('decorations',['name'=>'Summer glow','motif'=>'summer']);
        $eid=Decoration::where('name','Eid al-Fitr celebration')->firstOrFail();
        $this->assertFalse($eid->is_active);
        $eid->update(['starts_on'=>'2027-03-10','ends_on'=>'2027-03-12','is_active'=>true]);
        $this->travelTo(CarbonImmutable::parse('2027-03-09T12:00:00+03:00'));
        $this->actingAs($user)->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$eid->id])->assertForbidden();
        $this->travelTo(CarbonImmutable::parse('2027-03-10T12:00:00+03:00'));
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('event_invitation.decoration.motif','eid')->assertJsonPath('event_invitation.theme.name','Eid al-Fitr');
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$eid->id])->assertOk()->assertJsonPath('active.motif','eid');
    }

    public function test_profile_name_updates_only_authenticated_user_and_leaves_email_unchanged(): void
    {
        $user=$this->user();
        $other=$this->user();
        $this->patchJson('/api/user/profile',['name'=>'A new name'])->assertUnauthorized();
        $this->actingAs($user)->patchJson('/api/user/profile',['name'=>'   '])->assertUnprocessable();
        $this->patchJson('/api/user/profile',['name'=>' Asmaa Test ','email'=>'ignored@example.test','user_id'=>$other->id,'role'=>'admin'])->assertOk()->assertJsonPath('name','Asmaa Test');
        $this->assertSame($user->email,$user->fresh()->email);
        $this->assertSame('user',$user->fresh()->role);
        $this->assertSame($other->name,$other->fresh()->name);
    }

    public function test_card_transparency_is_premium_only_and_defaults_to_opaque(): void
    {
        $user=$this->user();
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('card_transparency_allowed',false)->assertJsonPath('card_opacity',100);
        $this->patchJson('/api/decorations/preference',['card_opacity'=>75])->assertForbidden();
        $plan=Plan::create(['name'=>'Premium','price'=>5,'currency'=>'JOD','billing_interval'=>'month','is_active'=>true]);
        $sub=$user->subscriptions()->forceCreate(['plan_id'=>$plan->id,'status'=>'active','ends_at'=>now()->addMonth()]);
        $this->patchJson('/api/decorations/preference',['card_opacity'=>49])->assertUnprocessable();
        $this->patchJson('/api/decorations/preference',['card_opacity'=>50])->assertOk()->assertJsonPath('card_transparency_allowed',true)->assertJsonPath('card_opacity',50);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('card_opacity',50);
        $sub->forceFill(['status'=>'expired','ends_at'=>now()->subDay()])->save();
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('card_transparency_allowed',false)->assertJsonPath('card_opacity',100);
    }
}
