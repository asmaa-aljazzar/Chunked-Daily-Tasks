<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class FocusStreamingTest extends TestCase
{
    use RefreshDatabase;

    public function test_youtube_search_returns_embeddable_metadata_and_reuses_cache(): void
    {
        config(['services.youtube.key'=>'test-only-key']);
        Http::fake(['https://www.googleapis.com/youtube/v3/search*'=>Http::response(['items'=>[
            ['id'=>['videoId'=>'abcdefghijk'],'snippet'=>['title'=>'Sample &amp; title','channelTitle'=>'Sample channel']],
            ['id'=>['videoId'=>'invalid'],'snippet'=>['title'=>'Invalid']],
        ]])]);
        $user=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $this->actingAs($user)->getJson('/api/focus-streaming/youtube?q=test')->assertOk()->assertJsonCount(1,'results')
            ->assertJsonPath('results.0.url','https://www.youtube.com/watch?v=abcdefghijk')->assertJsonPath('results.0.label','Sample & title');
        $this->getJson('/api/focus-streaming/youtube?q=test')->assertOk();
        Http::assertSentCount(1);
        Http::assertSent(fn($request)=>$request['videoEmbeddable']==='true' && $request['type']==='video');
    }

    public function test_youtube_connection_timeout_returns_friendly_message(): void
    {
        config(['services.youtube.key'=>'test-only-key']);
        Http::fake(fn () => throw new \Illuminate\Http\Client\ConnectionException('Connection timed out'));
        $this->actingAs(User::factory()->create(['role'=>'user','email_verified_at'=>now()]))
            ->getJson('/api/focus-streaming/youtube?q=timeout-test')->assertStatus(503)
            ->assertJsonPath('message','YouTube search took too long or could not connect. Try again, or use a link in Custom.');
    }

    public function test_youtube_search_requires_auth_and_optional_server_key(): void
    {
        $this->getJson('/api/focus-streaming/youtube?q=test')->assertUnauthorized();
        config(['services.youtube.key'=>null]);
        $this->actingAs(User::factory()->create(['role'=>'user','email_verified_at'=>now()]))
            ->getJson('/api/focus-streaming/youtube?q=test')->assertStatus(503);
    }
}
