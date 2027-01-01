<?php

namespace Tests\Feature;

use App\Models\Decoration;
use App\Models\Plan;
use App\Models\Theme;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DecorationSymbolAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_habits_and_journal_require_catalog_entitlements_but_keep_existing_content(): void
    {
        $this->travelTo(\Carbon\CarbonImmutable::parse('2027-01-01T12:00:00+03:00'));
        $user = User::factory()->create(['role'=>'user']);
        $this->actingAs($user);
        $fire = Decoration::where('name','Firelight')->firstOrFail();
        $water = Decoration::where('name','Flowing water')->firstOrFail();
        $gothic = Theme::where('special_key','gothic')->firstOrFail();
        $premium = "decor:d:{$fire->id}:0";
        $individual = "decor:d:{$water->id}:1";
        $collection = "decor:t:{$gothic->id}:2";
        $habit = ['title'=>'Read','weekdays'=>[1,2,3,4,5]];
        $page = ['title'=>'Note','font'=>'handwriting','ink'=>'theme','ai_allowed'=>false,'content'=>[]];
        $sticker = fn($symbol)=>['type'=>'decoration','symbol'=>$symbol,'size'=>'small'];
        $items = collect($this->getJson('/api/decorations')->assertOk()->json('special_icon_themes'))->keyBy('special_key');
        $this->assertFalse($items['gothic']['unlocked']);
        foreach ([$premium,$individual,$collection,'decor:d:99999999:0','decor:d:'.$water->id.':9'] as $symbol) {
            $this->postJson('/api/habits',[...$habit,'symbol'=>$symbol])->assertUnprocessable();
            $this->postJson('/api/reflections/pages',[...$page,'content'=>[$sticker($symbol)]])->assertUnprocessable();
        }
        $plan=Plan::create(['name'=>'Test icon access','price'=>5,'currency'=>'USD','billing_interval'=>'month','is_active'=>true]);
        $subscription=$user->subscriptions()->forceCreate(['plan_id'=>$plan->id,'status'=>'active','ends_at'=>now()->addMonth()]);
        $habitId=$this->postJson('/api/habits',[...$habit,'symbol'=>$premium])->assertCreated()->assertJsonPath('symbol',$premium)->json('id');
        $pageId=$this->postJson('/api/reflections/pages',[...$page,'content'=>[$sticker($premium)]])->assertOk()->assertJsonPath('page.content.0.symbol',$premium)->json('page.id');
        $this->postJson('/api/habits',[...$habit,'symbol'=>$individual])->assertUnprocessable();
        $this->postJson('/api/habits',[...$habit,'symbol'=>$collection])->assertUnprocessable();
        $subscription->forceFill(['status'=>'expired','ends_at'=>now()->subDay()])->save();
        $this->patchJson("/api/habits/{$habitId}",[...$habit,'symbol'=>$premium,'title'=>'Edited'])->assertOk()->assertJsonPath('symbol',$premium);
        $this->putJson("/api/reflections/pages/{$pageId}",[...$page,'content'=>[$sticker($premium),['type'=>'text','text'=>'Still editable']]])->assertOk();
        $this->putJson("/api/reflections/pages/{$pageId}",[...$page,'content'=>[$sticker($premium),$sticker($premium)]])->assertUnprocessable();
        foreach (['decoration:'.$water->id,'theme:'.$gothic->id] as $key) DB::table('cosmetic_owned_items')->insert(['user_id'=>$user->id,'item_key'=>$key,'created_at'=>now(),'updated_at'=>now()]);
        $this->postJson('/api/habits',[...$habit,'symbol'=>$individual])->assertCreated();
        $this->postJson('/api/reflections/pages',[...$page,'content'=>[$sticker($collection)]])->assertOk();
        $this->actingAs(User::factory()->create(['role'=>'user']))->postJson('/api/habits',[...$habit,'symbol'=>$collection])->assertUnprocessable();
    }
}
