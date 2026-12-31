<?php

namespace Tests\Feature;

use App\Models\Decoration;
use App\Models\Plan;
use App\Models\User;
use App\Services\StripeGateway;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Mockery;
use Tests\TestCase;

class DecorationCosmeticsTest extends TestCase
{
    use RefreshDatabase;
    private function member():User
    {
        $user=User::factory()->create(['role'=>'user']);
        $user->settings()->firstOrNew()->forceFill(['timezone'=>'Asia/Amman'])->save();
        return $user;
    }
    public function test_free_catalog_separates_premium_and_individual_and_hides_offseason():void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-29T12:00:00+03:00'));
        $user=$this->member();$this->actingAs($user);
        $fire=Decoration::where('name','Firelight')->firstOrFail();
        $water=Decoration::where('name','Flowing water')->firstOrFail();
        $items=collect($this->getJson('/api/decorations')->assertOk()->json('presets'))->keyBy('name');
        $this->assertSame('free',$items['Winter hush']['access_tier']);
        $this->assertTrue($items['Winter hush']['unlocked']);
        $this->assertSame('premium',$items['Firelight']['access_tier']);
        $this->assertFalse($items['Firelight']['unlocked']);
        $this->assertSame('individual',$items['Flowing water']['access_tier']);
        $this->assertSame(175,$items['Flowing water']['price_minor']);
        $this->assertFalse($items['Flowing water']['unlocked']);
        foreach(['Spring bloom','Summer glow','Autumn leaves','Birthday glow','New Year fireworks','Ramadan lanterns','Eid al-Fitr celebration','Eid al-Adha celebration'] as $hidden)$this->assertFalse($items->has($hidden),$hidden);
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$fire->id])->assertForbidden();
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$water->id])->assertForbidden();
        $plan=Plan::create(['name'=>'Paid cosmetics test','price'=>5,'currency'=>'USD','billing_interval'=>'month','is_active'=>true]);
        $subscription=$user->subscriptions()->forceCreate(['plan_id'=>$plan->id,'status'=>'active','ends_at'=>now()->addMonth()]);
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$fire->id])->assertOk()->assertJsonPath('active.id',$fire->id);
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$water->id])->assertForbidden();
        $subscription->forceFill(['status'=>'expired','ends_at'=>now()->subDay()])->save();
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('active',null);
        DB::table('cosmetic_owned_items')->insert(['user_id'=>$user->id,'item_key'=>'decoration:'.$water->id,'created_at'=>now(),'updated_at'=>now()]);
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$water->id])->assertOk()->assertJsonPath('active.id',$water->id)->assertJsonPath('active.owned',true);
        $other=$this->member();
        $this->actingAs($other)->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$water->id])->assertForbidden();
    }
    public function test_purchased_seasonal_collection_remains_owned_and_selectable_after_event():void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-29T12:00:00+03:00'));
        $user=$this->member();$other=$this->member();$spring=Decoration::where('name','Spring bloom')->firstOrFail();
        $spring->update(['access_tier'=>'individual','price_minor'=>175]);
        DB::table('cosmetic_owned_items')->insert(['user_id'=>$user->id,'item_key'=>'decoration:'.$spring->id,'created_at'=>now(),'updated_at'=>now()]);
        $this->actingAs($user)->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$spring->id])->assertOk()->assertJsonPath('active.id',$spring->id)->assertJsonPath('active.owned',true);
        $this->actingAs($other)->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$spring->id])->assertForbidden();
        $this->assertFalse(collect($this->getJson('/api/decorations')->json('presets'))->contains('id',$spring->id));
        $spring->update(['is_active'=>false]);
        $this->actingAs($user)->getJson('/api/decorations')->assertOk()->assertJsonPath('active',null);
    }

    public function test_decoration_checkout_uses_server_price_and_confirms_permanent_ownership():void
    {
        $user=$this->member();$water=Decoration::where('name','Flowing water')->firstOrFail();
        $key='decoration:'.$water->id;
        $gateway=Mockery::mock(StripeGateway::class);$this->app->instance(StripeGateway::class,$gateway);
        $gateway->shouldReceive('ready')->andReturn(true);
        $gateway->shouldReceive('checkout')->once()->withArgs(fn($body,$id)=>$body['line_items'][0]['price_data']['unit_amount']===175&&$body['line_items'][0]['price_data']['currency']==='usd'&&$body['metadata']['chunked_purchase']==='decoration'&&$body['metadata']['item_key']===$key&&str_contains($body['success_url'],'/profile?cosmetic_checkout=')&&str_ends_with($body['success_url'],'#decorations'))->andReturn(['id'=>'cs_test_decoration','url'=>'https://checkout.stripe.com/c/pay/test','expires_at'=>now()->addHour()->timestamp]);
        $this->actingAs($user)->postJson('/api/billing/cosmetics/checkout',['item_key'=>$key,'request_key'=>(string)Str::uuid(),'amount'=>1])->assertOk();
        $this->assertDatabaseMissing('cosmetic_owned_items',['user_id'=>$user->id,'item_key'=>$key]);
        $session=['id'=>'cs_test_decoration','mode'=>'payment','status'=>'complete','payment_status'=>'paid','currency'=>'usd','amount_total'=>175,'payment_intent'=>'pi_decoration_test','client_reference_id'=>(string)$user->id,'metadata'=>['chunked_purchase'=>'decoration','item_key'=>$key,'user_id'=>(string)$user->id]];
        $gateway->shouldReceive('checkoutSession')->once()->with('cs_test_decoration')->andReturn($session);
        $this->getJson('/api/billing/cosmetics/status?session_id=cs_test_decoration')->assertOk()->assertJsonPath('status','paid')->assertJsonPath('item_key',$key);
        $this->assertDatabaseHas('cosmetic_owned_items',['user_id'=>$user->id,'item_key'=>$key]);
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$water->id])->assertOk()->assertJsonPath('active.owned',true);
        $this->postJson('/api/billing/cosmetics/checkout',['item_key'=>$key,'request_key'=>(string)Str::uuid()])->assertConflict();
    }
    public function test_theme_uses_same_verified_checkout_and_permanent_ownership():void
    {
        $user=$this->member();$theme=\App\Models\Theme::where('name','Twilight aurora')->firstOrFail();$key='theme:'.$theme->id;
        $gateway=Mockery::mock(StripeGateway::class);$this->app->instance(StripeGateway::class,$gateway);
        $gateway->shouldReceive('ready')->andReturn(true);
        $gateway->shouldReceive('checkout')->once()->withArgs(fn($body,$id)=>$body['line_items'][0]['price_data']['unit_amount']===175&&$body['metadata']['chunked_purchase']==='theme'&&$body['metadata']['item_key']===$key&&str_contains($body['success_url'],'/settings?cosmetic_checkout='))->andReturn(['id'=>'cs_test_theme','url'=>'https://checkout.stripe.com/c/pay/test','expires_at'=>now()->addHour()->timestamp]);
        $this->actingAs($user)->postJson('/api/billing/cosmetics/checkout',['item_key'=>$key,'request_key'=>(string)Str::uuid(),'amount'=>1])->assertOk();
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$theme->id])->assertForbidden();
        $session=['id'=>'cs_test_theme','mode'=>'payment','status'=>'complete','payment_status'=>'paid','currency'=>'usd','amount_total'=>175,'payment_intent'=>'pi_theme_test','client_reference_id'=>(string)$user->id,'metadata'=>['chunked_purchase'=>'theme','item_key'=>$key,'user_id'=>(string)$user->id]];
        $gateway->shouldReceive('checkoutSession')->once()->with('cs_test_theme')->andReturn($session);
        $this->getJson('/api/billing/cosmetics/status?session_id=cs_test_theme')->assertOk()->assertJsonPath('status','paid');
        $this->patchJson('/api/user/settings/theme',['theme_id'=>$theme->id])->assertOk()->assertJsonPath('theme_id',$theme->id);
        $this->assertDatabaseHas('cosmetic_owned_items',['user_id'=>$user->id,'item_key'=>$key]);
    }
    public function test_explicit_decoration_choice_exits_birthday_override():void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-29T12:00:00+03:00'));
        $user=$this->member();$this->actingAs($user);
        $this->patchJson('/api/user/birthday',['birthday'=>'12-29','mode'=>true,'dismiss_greeting'=>true])->assertOk()->assertJsonPath('mode',true);
        $this->getJson('/api/decorations')->assertOk()->assertJsonPath('active.name','Birthday glow');
        $star=Decoration::where('name','Starry night')->firstOrFail();
        $this->patchJson('/api/decorations/preference',['mode'=>'manual','selected_id'=>$star->id])->assertOk()->assertJsonPath('active.id',$star->id)->assertJsonPath('birthday_mode',false);
        $this->getJson('/api/user/birthday')->assertOk()->assertJsonPath('mode',false)->assertJsonPath('show_greeting',false);
    }
}
