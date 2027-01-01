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

    public function test_watch_metadata_is_authenticated_validated_and_returns_titles_only(): void
    {
        config(['services.youtube.key'=>'test-only-key']);
        Http::fake([
            'https://www.googleapis.com/youtube/v3/videos*'=>Http::response(['items'=>[['id'=>'abcdefghijk','snippet'=>['title'=>'Lesson title']]]]),
            'https://www.googleapis.com/youtube/v3/playlists*'=>Http::response(['items'=>[['id'=>'PL_sample','snippet'=>['title'=>'Course playlist']]]]),
        ]);
        $payload=['videos'=>['abcdefghijk'],'playlists'=>['PL_sample']];
        $this->postJson('/api/focus-streaming/youtube/metadata',$payload)->assertUnauthorized();
        $this->actingAs(User::factory()->create(['role'=>'user','email_verified_at'=>now()]))
            ->postJson('/api/focus-streaming/youtube/metadata',$payload)->assertOk()
            ->assertJsonPath('titles.videos:abcdefghijk','Lesson title')->assertJsonPath('titles.playlists:PL_sample','Course playlist');
        $this->postJson('/api/focus-streaming/youtube/metadata',$payload)->assertOk();
        $this->postJson('/api/focus-streaming/youtube/metadata',['videos'=>['https://unsafe.example']])->assertUnprocessable();
        Http::assertSentCount(2);
    }

    public function test_watch_metadata_gracefully_falls_back_when_api_key_is_missing(): void
    {
        config(['services.youtube.key'=>null]);
        Http::fake(['https://www.youtube.com/oembed*'=>Http::response(['title'=>'Public lesson'])]);
        $this->actingAs(User::factory()->create(['role'=>'user','email_verified_at'=>now()]))
            ->postJson('/api/focus-streaming/youtube/metadata',['videos'=>['abcdefghijk']])
            ->assertOk()->assertJsonPath('titles.videos:abcdefghijk','Public lesson');
        Http::assertSentCount(1);
        Http::assertSent(fn($request)=>$request['url']==='https://www.youtube.com/watch?v=abcdefghijk');
    }

    public function test_playlist_entries_return_titles_positions_availability_and_next_page(): void
    {
        config(['services.youtube.key'=>'test-only-key']);
        Http::fake(['https://www.googleapis.com/youtube/v3/playlistItems*'=>Http::response(['items'=>[
            ['snippet'=>['title'=>'Lecture one','position'=>0],'contentDetails'=>['videoId'=>'abcdefghijk']],
            ['snippet'=>['title'=>'Private video','position'=>1],'contentDetails'=>['videoId'=>'abcdefghij2']],
        ],'nextPageToken'=>'next-page','pageInfo'=>['totalResults'=>52]])]);
        $this->getJson('/api/focus-streaming/youtube/playlist?id=PL_sample')->assertUnauthorized();
        $this->actingAs(User::factory()->create(['role'=>'user','email_verified_at'=>now()]))
            ->getJson('/api/focus-streaming/youtube/playlist?id=PL_sample')->assertOk()
            ->assertJsonPath('entries.0.title','Lecture one')->assertJsonPath('entries.0.position',0)
            ->assertJsonPath('entries.1.available',false)->assertJsonPath('next_page_token','next-page')->assertJsonPath('total',52);
        $this->getJson('/api/focus-streaming/youtube/playlist?id=PL_sample')->assertOk();
        $this->getJson('/api/focus-streaming/youtube/playlist?id=PL_sample&page_token=next-page')->assertOk();
        Http::assertSentCount(2);
        Http::assertSent(fn($request)=>$request['playlistId']==='PL_sample' && ($request['pageToken']??null)==='next-page');
    }
}
