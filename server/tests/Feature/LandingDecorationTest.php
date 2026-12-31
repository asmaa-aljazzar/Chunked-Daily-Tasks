<?php

namespace Tests\Feature;

use App\Models\Decoration;
use App\Models\Theme;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LandingDecorationTest extends TestCase
{
    use RefreshDatabase;

    private function collection(string $name, string $season, string $motif, array $extra = []): Decoration
    {
        return Decoration::create([
            'name' => $name, 'season' => $season, 'motif' => $motif,
            'frame' => 'orbit', 'primary_color' => '#455c71', 'secondary_color' => '#d7b875',
            'is_active' => true, ...$extra,
        ]);
    }

    public function test_guest_only_sees_the_explicitly_enabled_public_illustration(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-31T12:00:00+03:00'));
        $winter = $this->collection('Landing snow', 'winter', 'snow');
        $this->getJson('/api/public/landing-decoration')->assertOk()->assertExactJson(['decoration'=>null,'palette'=>null]);

        $admin = User::factory()->create(['role'=>'admin']);
        $this->actingAs($admin)->patchJson("/api/admin/decorations/{$winter->id}/landing", ['show_on_landing'=>true])
            ->assertOk()->assertExactJson(['id'=>$winter->id,'show_on_landing'=>true]);

        // No auth is needed, and no member or subscription data is returned.
        auth()->forgetGuards();
        $this->getJson('/api/public/landing-decoration')->assertOk()->assertExactJson(['decoration'=>[
            'motif'=>'snow','primary_color'=>'#455c71','secondary_color'=>'#d7b875',
        ],'palette'=>null]);
        $this->assertDatabaseHas('decorations',['id'=>$winter->id,'show_on_landing'=>true]);
        $this->assertDatabaseMissing('user_settings',['user_id'=>$admin->id,'decoration_id'=>$winter->id]);

        $this->actingAs($admin)->patchJson("/api/admin/decorations/{$winter->id}/landing", ['show_on_landing'=>false])->assertOk();
        $this->getJson('/api/public/landing-decoration')->assertExactJson(['decoration'=>null,'palette'=>null]);
    }

    public function test_landing_uses_jordan_calendar_and_scheduled_events_before_seasons(): void
    {
        $winter = $this->collection('Landing winter', 'winter', 'snow', ['show_on_landing'=>true]);
        $newYear = $this->collection('Landing new year', 'newyear', 'fireworks', ['show_on_landing'=>true]);
        $ramadan = $this->collection('Landing Ramadan', 'custom', 'lanterns', [
            'show_on_landing'=>true,'starts_on'=>'2027-01-10','ends_on'=>'2027-01-11',
        ]);
        $this->travelTo(CarbonImmutable::parse('2026-12-30T20:59:59Z'));
        $this->getJson('/api/public/landing-decoration')->assertJsonPath('decoration.motif','snow');
        $this->travelTo(CarbonImmutable::parse('2026-12-30T21:00:00Z')); // 31 December in Amman
        $this->getJson('/api/public/landing-decoration')->assertJsonPath('decoration.motif','fireworks');
        $this->travelTo(CarbonImmutable::parse('2027-01-03T12:00:00+03:00'));
        $this->getJson('/api/public/landing-decoration')->assertJsonPath('decoration.motif','snow');
        $this->travelTo(CarbonImmutable::parse('2027-01-10T12:00:00+03:00'));
        $this->getJson('/api/public/landing-decoration')->assertJsonPath('decoration.motif','lanterns');
        $this->travelTo(CarbonImmutable::parse('2027-01-12T12:00:00+03:00'));
        $this->getJson('/api/public/landing-decoration')->assertJsonPath('decoration.motif','snow');
        $this->travelTo(CarbonImmutable::parse('2027-06-01T12:00:00+03:00'));
        $this->getJson('/api/public/landing-decoration')->assertExactJson(['decoration'=>null,'palette'=>null]);
    }

    public function test_birthdays_private_items_and_unapproved_or_inactive_collections_are_excluded(): void
    {
        $this->travelTo(CarbonImmutable::parse('2027-06-12T12:00:00+03:00'));
        $member=User::factory()->create(['role'=>'user']);
        $birthday=$this->collection('Landing forbidden birthday','birthday','balloons',['show_on_landing'=>true]);
        $private=$this->collection('Landing private','summer','sparkles',['user_id'=>$member->id,'show_on_landing'=>true]);
        $inactive=$this->collection('Landing hidden','summer','summer',['is_active'=>false,'show_on_landing'=>true]);
        $summer=$this->collection('Landing unapproved','summer','summer');

        $this->getJson('/api/public/landing-decoration')->assertOk()->assertExactJson(['decoration'=>null,'palette'=>null]);
        $this->patchJson("/api/admin/decorations/{$summer->id}/landing", ['show_on_landing'=>true])->assertUnauthorized();
        $this->actingAs($member)->patchJson("/api/admin/decorations/{$summer->id}/landing", ['show_on_landing'=>true])->assertForbidden();
        $admin=User::factory()->create(['role'=>'admin']);
        $this->actingAs($admin)->patchJson("/api/admin/decorations/{$birthday->id}/landing", ['show_on_landing'=>true])->assertUnprocessable();
        $this->patchJson("/api/admin/decorations/{$private->id}/landing", ['show_on_landing'=>true])->assertNotFound();
        $this->patchJson("/api/admin/decorations/{$summer->id}/landing", ['show_on_landing'=>true])->assertOk();
        $this->getJson('/api/public/landing-decoration')->assertJsonPath('decoration.motif','summer');
        $summer->update(['is_active'=>false]);
        $this->getJson('/api/public/landing-decoration')->assertExactJson(['decoration'=>null,'palette'=>null]);
    }

    public function test_landing_exposes_only_safe_linked_dual_palettes_and_falls_back_if_unavailable(): void
    {
        $this->travelTo(CarbonImmutable::parse('2027-02-10T12:00:00+03:00'));
        $light=['primary'=>'#416ea2','background'=>'#eff5fc','surface'=>'#fafcff','text'=>'#192d43','accent'=>'#bca8e3'];
        $dark=['primary'=>'#96c7f9','background'=>'#17283a','surface'=>'#243750','text'=>'#eff6ff','accent'=>'#e2c6f8'];
        $theme=Theme::create(['name'=>'Linked landing palette','mode'=>'light','colors'=>$light,'light_colors'=>[...$light,'secret'=>'no'],'dark_colors'=>$dark,'is_active'=>true]);
        $winter=$this->collection('Landing snow','winter','snow',['show_on_landing'=>true,'theme_id'=>$theme->id]);
        $effect=['motif'=>'snow','primary_color'=>'#455c71','secondary_color'=>'#d7b875'];
        $this->getJson('/api/public/landing-decoration')->assertOk()->assertExactJson(['decoration'=>$effect,'palette'=>['light'=>$light,'dark'=>$dark]]);
        $theme->update(['dark_colors'=>[...$dark,'text'=>'url(#invalid)']]);
        $this->getJson('/api/public/landing-decoration')->assertExactJson(['decoration'=>$effect,'palette'=>['light'=>$light,'dark'=>null]]);
        $theme->update(['is_active'=>false]);
        $this->getJson('/api/public/landing-decoration')->assertExactJson(['decoration'=>$effect,'palette'=>null]);
        $member=User::factory()->create(['role'=>'user']);
        $theme->forceFill(['user_id'=>$member->id,'is_active'=>true])->save();
        $this->getJson('/api/public/landing-decoration')->assertExactJson(['decoration'=>$effect,'palette'=>null]);
        $winter->update(['show_on_landing'=>false]);
        $this->getJson('/api/public/landing-decoration')->assertExactJson(['decoration'=>null,'palette'=>null]);
    }
}
