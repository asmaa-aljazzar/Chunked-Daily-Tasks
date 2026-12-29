<?php

namespace Tests\Feature;
use App\Models\User;
use App\Models\Plan;
use App\Models\Decoration;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class DecorationAiDesignerTest extends TestCase
{
    use RefreshDatabase;
    private function member(bool $paid = true, bool $allowed = true, int $limit = 3): User
    {
        $user = User::factory()->create(['role'=>'user','name'=>'Private account name']);
        $user->settings()->firstOrNew()->forceFill(['timezone'=>'Asia/Amman'])->save();
        if($paid){
            $plan=Plan::create(['name'=>'Designer plan','price'=>5,'currency'=>'JOD','billing_interval'=>'month','is_active'=>true,'features'=>['decorations'=>['custom'=>$allowed],'ai'=>['daily_requests'=>$limit]]]);
            $user->subscriptions()->forceCreate(['plan_id'=>$plan->id,'status'=>'active','ends_at'=>now()->addMonth()]);
        }
        return $user;
    }

    private function fakeGemini(array $design): void
    {
        config(['services.gemini.key'=>'synthetic-test-key','services.gemini.model'=>'test-model','services.gemini.fallback_model'=>null]);
        Http::preventStrayRequests();
        Http::fake(['https://generativelanguage.googleapis.com/*'=>Http::response(['candidates'=>[['finishReason'=>'STOP','content'=>['parts'=>[['text'=>json_encode($design,JSON_THROW_ON_ERROR)]]]]]],200)]);
    }

    private function design(): array { return ['name'=>'Golden forest','motif'=>'leaves','frame'=>'garland','primary_color'=>'#a6734c','secondary_color'=>'#f4cf73','motion'=>'subtle']; }

    public function test_free_and_ineligible_members_and_unconsented_prompts_never_reach_gemini(): void
    {
        $this->fakeGemini($this->design());
        $prompt=['prompt'=>'Warm woodland with falling leaves','consent'=>true];
        $this->postJson('/api/decorations/design',$prompt)->assertUnauthorized();
        $this->actingAs($this->member(false))->postJson('/api/decorations/design',$prompt)->assertForbidden();
        $this->actingAs($this->member(true,false))->postJson('/api/decorations/design',$prompt)->assertForbidden();
        $this->actingAs($this->member())->postJson('/api/decorations/design',['prompt'=>'Warm woodland','consent'=>false])->assertUnprocessable();
        $this->postJson('/api/decorations/design',['prompt'=>'Warm woodland'])->assertUnprocessable();
        $this->postJson('/api/decorations/design',['prompt'=>str_repeat('x',501),'consent'=>true])->assertUnprocessable();
        Http::assertNothingSent();
        $this->assertDatabaseCount('ai_daily_usages',0);
    }

    public function test_only_typed_idea_is_sent_and_preview_does_not_save_any_decoration(): void
    {
        $this->fakeGemini($this->design());
        $user=$this->member();
        $prompt='A warm woodland with dancing gold leaves';
        $this->actingAs($user)->postJson('/api/decorations/design',['prompt'=>$prompt,'consent'=>true,'user_name'=>'NOT SENT','reflection'=>'NOT SENT'])
            ->assertOk()->assertJsonPath('design.motif','leaves')->assertJsonPath('design.motion','subtle')->assertJsonPath('usage.remaining',2);
        Http::assertSent(function($request)use($prompt){
            $payload=$request->data();
            return $request->url()==='https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent'
                && $payload['contents']===[['role'=>'user','parts'=>[['text'=>$prompt]]]]
                && !str_contains(json_encode($payload),'Private account name')
                && !str_contains(json_encode($payload),'NOT SENT');
        });
        Http::assertSentCount(1);
        $this->assertDatabaseMissing('decorations',['user_id'=>$user->id]);
        $this->assertDatabaseHas('ai_daily_usages',['user_id'=>$user->id,'requests_count'=>1]);
    }

    public function test_rejects_unknown_fields_bad_colors_and_enforces_shared_daily_limit(): void
    {
        $this->fakeGemini([...$this->design(),'primary_color'=>'javascript:alert(1)','external_url'=>'https://example.com']);
        $user=$this->member(true,true,1);
        $this->actingAs($user)->postJson('/api/decorations/design',['prompt'=>'A forest at dusk','consent'=>true])->assertStatus(502)->assertJsonPath('usage.remaining',0);
        $this->postJson('/api/decorations/design',['prompt'=>'A second forest','consent'=>true])->assertStatus(429);
        Http::assertSentCount(1);
        $this->assertDatabaseMissing('decorations',['user_id'=>$user->id]);
    }
}
