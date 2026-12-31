<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\StripeGateway;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Mockery;
use Tests\TestCase;

class SproutCheckoutTest extends TestCase
{
    use RefreshDatabase;
    private function fixture(): array {
        $user=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $gateway=Mockery::mock(StripeGateway::class);
        $this->app->instance(StripeGateway::class,$gateway);
        $gateway->shouldReceive('ready')->andReturn(true);
        $this->actingAs($user);
        return [$user,$gateway];
    }
    private function input(string $item='hat:explorer'): array {
        return ['item_key'=>$item,'request_key'=>(string)Str::uuid()];
    }
    private function remoteSession(User $user,array $extra=[]): array {
        return array_replace(['id'=>'cs_test_sprout','mode'=>'payment','status'=>'open','payment_status'=>'unpaid','currency'=>'usd','amount_total'=>175,'client_reference_id'=>(string)$user->id,'metadata'=>['chunked_purchase'=>'sprout','item_key'=>'hat:explorer','user_id'=>(string)$user->id]],$extra);
    }
    private function start(User $user,$gateway,array $input): void {
        $gateway->shouldReceive('checkout')->once()->withArgs(function($body,$key) use($user) {
            return $body['mode']==='payment' && $body['line_items'][0]['price_data']['unit_amount']===175 && $body['line_items'][0]['price_data']['currency']==='usd' && $body['metadata']['user_id']===(string)$user->id && str_contains($body['success_url'],'{CHECKOUT_SESSION_ID}') && str_starts_with($key,'chunked:sprout:');
        })->andReturn(['id'=>'cs_test_sprout','url'=>'https://checkout.stripe.com/c/pay/test','expires_at'=>now()->addHour()->timestamp]);
        $this->postJson('/api/billing/sprout/checkout',[...$input,'amount'=>1,'currency'=>'usd','success_url'=>'https://untrusted.invalid'])->assertOk()->assertJsonPath('url','https://checkout.stripe.com/c/pay/test');
    }
    public function test_independent_checkout_uses_catalog_price_and_never_grants_from_checkout_creation(): void {
        [$user,$gateway]=$this->fixture();
        $input=$this->input();
        $this->postJson('/api/billing/sprout/checkout',$this->input('hat:crown'))->assertUnprocessable();
        $this->postJson('/api/billing/sprout/checkout',$this->input('hat:party'))->assertUnprocessable();
        $this->start($user,$gateway,$input);
        $gateway->shouldReceive('checkoutSession')->with('cs_test_sprout')->twice()->andReturn($this->remoteSession($user));
        $this->postJson('/api/billing/sprout/checkout',$input)->assertOk()->assertJsonPath('url','https://checkout.stripe.com/c/pay/test');
        $this->getJson('/api/billing/sprout/status?session_id=cs_test_sprout')->assertOk()->assertJsonPath('status','pending');
        $this->assertDatabaseCount('cosmetic_checkouts',1);
        $this->assertDatabaseCount('cosmetic_owned_items',0);
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'explorer']])->assertForbidden();
    }
    public function test_signed_webhook_grants_only_matching_paid_purchase_once_and_unlocks_without_premium(): void {
        [$user,$gateway]=$this->fixture();
        $input=$this->input();$this->start($user,$gateway,$input);
        $event=['id'=>'evt_sprout','type'=>'checkout.session.completed','data'=>['object'=>['id'=>'cs_test_sprout']]];
        $gateway->shouldReceive('event')->with('invalid','bad')->andThrow(new \UnexpectedValueException());
        $this->call('POST','/api/billing/stripe/webhook',[],[],[],['HTTP_STRIPE_SIGNATURE'=>'bad'],'invalid')->assertStatus(400);
        $gateway->shouldReceive('event')->with('verified','sig')->twice()->andReturn($event);
        $gateway->shouldReceive('checkoutSession')->with('cs_test_sprout')->once()->andReturn($this->remoteSession($user,['status'=>'complete','payment_status'=>'paid','payment_intent'=>'pi_test_sprout']));
        $this->call('POST','/api/billing/stripe/webhook',[],[],[],['HTTP_STRIPE_SIGNATURE'=>'sig'],'verified')->assertNoContent();
        $this->call('POST','/api/billing/stripe/webhook',[],[],[],['HTTP_STRIPE_SIGNATURE'=>'sig'],'verified')->assertNoContent();
        $this->assertDatabaseCount('cosmetic_owned_items',1);
        $this->assertDatabaseHas('cosmetic_checkouts',['user_id'=>$user->id,'status'=>'paid','amount'=>175]);
        $this->assertFalse($user->fresh()->hasPremiumSubscription());
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'explorer']])->assertOk()->assertJsonPath('sprout_style.hat','explorer');
        $this->postJson('/api/billing/sprout/checkout',$this->input())->assertConflict();
        $other=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $this->actingAs($other)->getJson('/api/billing/sprout/status?session_id=cs_test_sprout')->assertNotFound();
        $this->patchJson('/api/decorations/preference',['sprout_style'=>['hat'=>'explorer']])->assertForbidden();
    }
    public function test_canonical_amount_and_account_are_verified_before_return_unlocks(): void {
        [$user,$gateway]=$this->fixture();$this->start($user,$gateway,$this->input());
        $bad=$this->remoteSession($user,['status'=>'complete','payment_status'=>'paid','payment_intent'=>'pi_wrong','amount_total'=>1]);
        $good=$this->remoteSession($user,['status'=>'complete','payment_status'=>'paid','payment_intent'=>'pi_good']);
        $gateway->shouldReceive('checkoutSession')->with('cs_test_sprout')->twice()->andReturn($bad,$good);
        $this->getJson('/api/billing/sprout/status?session_id=cs_test_sprout')->assertUnprocessable();
        $this->assertDatabaseCount('cosmetic_owned_items',0);
        $this->getJson('/api/billing/sprout/status?session_id=cs_test_sprout')->assertOk()->assertJsonPath('status','paid');
        $this->assertDatabaseHas('cosmetic_owned_items',['user_id'=>$user->id,'item_key'=>'hat:explorer']);
    }
    public function test_unconfigured_provider_cannot_create_checkout(): void {
        config(['services.stripe.secret'=>null,'services.stripe.webhook_secret'=>null]);
        $this->actingAs(User::factory()->create(['role'=>'user','email_verified_at'=>now()]))->postJson('/api/billing/sprout/checkout',$this->input())->assertStatus(503);
        $this->assertDatabaseCount('cosmetic_checkouts',0);
    }
}
