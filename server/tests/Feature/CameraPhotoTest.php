<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class CameraPhotoTest extends TestCase
{
    use RefreshDatabase;

    private function signIn(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'user', 'email_verified_at' => now()]));
    }

    private function photo(int $id = 42): array
    {
        return [
            'pageid' => $id, 'ns' => 6, 'title' => 'File:Mountain_study_'.$id.'.jpg',
            'imageinfo' => [[
                'mime' => 'image/jpeg', 'width' => 4000, 'height' => 2250,
                'thumbwidth' => 1280, 'thumbheight' => 720,
                'thumburl' => 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Mountain'.$id.'.jpg/1280px-Mountain'.$id.'.jpg',
                'url' => 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Mountain'.$id.'.jpg',
                'descriptionurl' => 'https://commons.wikimedia.org/wiki/File:Mountain'.$id.'.jpg',
                'extmetadata' => [
                    'LicenseShortName' => ['value' => 'Public domain'],
                    'Copyrighted' => ['value' => 'False'],
                    'Artist' => ['value' => '<a href="/wiki/User:Author">Author &amp; team</a>'],
                ],
            ]],
        ];
    }

    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
    }

    public function test_authentication_and_validation(): void
    {
        Http::fake();
        $this->getJson('/api/camera-photos')->assertUnauthorized();
        $this->getJson('/api/camera-photos/42')->assertUnauthorized();
        $this->signIn();
        $this->getJson('/api/camera-photos?query[]=nature')->assertUnprocessable();
        $this->getJson('/api/camera-photos?query='.str_repeat('a', 81))->assertUnprocessable();
        $this->getJson('/api/camera-photos?page=0')->assertUnprocessable();
        $this->getJson('/api/camera-photos?page=51')->assertUnprocessable();
        $this->getJson('/api/camera-photos/0')->assertNotFound();
        Http::assertNothingSent();
    }

    public function test_safe_public_domain_results_cache_and_use_fixed_endpoint(): void
    {
        $bad = [];
        $unsafe = $this->photo(43);
        $unsafe['imageinfo'][0]['thumburl'] = 'https://upload.wikimedia.org.evil.example/wikipedia/commons/thumb/photo.jpg';
        $bad[] = $unsafe;
        $wrongLicense = $this->photo(44);
        $wrongLicense['imageinfo'][0]['extmetadata']['LicenseShortName']['value'] = 'CC BY 4.0';
        $bad[] = $wrongLicense;
        $restricted = $this->photo(45);
        $restricted['imageinfo'][0]['extmetadata']['Restrictions']['value'] = 'Personality rights';
        $bad[] = $restricted;
        $portrait = $this->photo(46);
        $portrait['imageinfo'][0]['width'] = 100;
        $bad[] = $portrait;
        $copyrighted = $this->photo(47);
        $copyrighted['imageinfo'][0]['extmetadata']['Copyrighted']['value'] = 'True';
        $bad[] = $copyrighted;
        $oversized = $this->photo(48);
        $oversized['imageinfo'][0]['thumbwidth'] = 5000;
        $bad[] = $oversized;
        $cc0 = $this->photo(49);
        $cc0['imageinfo'][0]['extmetadata']['LicenseShortName']['value'] = 'CC0';
        $cc0['imageinfo'][0]['extmetadata']['Copyrighted']['value'] = 'True';
        $cc0['imageinfo'][0]['extmetadata']['LicenseUrl']['value'] = 'http://creativecommons.org/publicdomain/zero/1.0/deed.en';
        $claimed = $cc0;
        $claimed['pageid'] = 50;
        $claimed['imageinfo'][0]['extmetadata']['LicenseUrl']['value'] = 'https://creativecommons.org.evil.example/publicdomain/zero/1.0/';
        $bad[] = $claimed;
        $unverified = $cc0;
        $unverified['pageid'] = 51;
        unset($unverified['imageinfo'][0]['extmetadata']['LicenseUrl']);
        $bad[] = $unverified;
        $restrictedCc0 = $cc0;
        $restrictedCc0['pageid'] = 52;
        $restrictedCc0['imageinfo'][0]['extmetadata']['Restrictions']['value'] = 'Other restrictions';
        $bad[] = $restrictedCc0;
        $cc0['imageinfo'][0]['thumburl'] = str_replace('thumb.wikimedia.org', 'upload.wikimedia.org', $cc0['imageinfo'][0]['thumburl']);
        Http::fake(['https://commons.wikimedia.org/w/api.php*' => Http::response([
            'query' => ['pages' => [$this->photo(), ...$bad, $cc0]],
            'continue' => ['gsroffset' => 24],
        ])]);
        $this->signIn();
        $response = $this->getJson('/api/camera-photos?query=Nature&page=1')
            ->assertOk()->assertJsonCount(2, 'photos')->assertJsonPath('photos.0.id', 42)
            ->assertJsonPath('photos.0.title', 'Mountain study 42')
            ->assertJsonPath('photos.0.photographer', 'Author & team')
            ->assertJsonPath('photos.0.source_url', 'https://commons.wikimedia.org/wiki/File:Mountain42.jpg')
            ->assertJsonPath('photos.0.photographer_url', 'https://commons.wikimedia.org/wiki/File:Mountain42.jpg')
            ->assertJsonPath('photos.0.url', $this->photo()['imageinfo'][0]['thumburl'])
            ->assertJsonPath('photos.0.thumbnail', $this->photo()['imageinfo'][0]['thumburl'])
            ->assertJsonPath('photos.1.id', 49)->assertJsonPath('has_more', true);
        $this->getJson('/api/camera-photos?query=nature')->assertExactJson($response->json());
        $this->getJson('/api/camera-photos/42')->assertExactJson($response->json('photos.0'));
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => str_starts_with($request->url(), 'https://commons.wikimedia.org/w/api.php?')
            && $request->hasHeader('User-Agent', 'Chunked/1.0 (https://13.50.105.47)')
            && !$request->hasHeader('Authorization')
            && $request['gsrsearch'] === 'nature photograph filetype:bitmap'
            && (int) $request['gsrnamespace'] === 6 && (int) $request['gsrlimit'] === 24
            && (int) $request['iiurlwidth'] === 1200);
    }

    public function test_detail_lookup_returns_photo_directly_and_caches(): void
    {
        Http::fake(['https://commons.wikimedia.org/w/api.php*' => Http::response(['query' => ['pages' => [$this->photo(99)]]])]);
        $this->signIn();
        $response = $this->getJson('/api/camera-photos/99')->assertOk()->assertJsonPath('id', 99);
        $this->getJson('/api/camera-photos/99')->assertExactJson($response->json());
        Http::assertSentCount(1);
        Http::assertSent(fn($request) => $request['pageids'] === '99');
    }

    public function test_search_modifiers_are_not_passed_through_and_page_offset_is_bounded(): void
    {
        Http::fake(['https://commons.wikimedia.org/w/api.php*' => Http::response(['query' => ['pages' => []]])]);
        $this->signIn();
        $this->getJson('/api/camera-photos?query=mountain%20filetype%3Avideo&page=2')->assertOk()->assertJsonPath('has_more', false);
        Http::assertSent(fn ($request) => $request['gsrsearch'] === 'mountain filetype video photograph filetype:bitmap'
            && (int) $request['gsroffset'] === 24);
    }

    public function test_default_gallery_uses_verified_titles_without_search_and_caches(): void
    {
        Http::fake(['https://commons.wikimedia.org/w/api.php*' => Http::response([
            'query' => ['pages' => [$this->photo()]],
            'continue' => ['gsroffset' => 24],
        ])]);
        $this->signIn();
        $this->getJson('/api/camera-photos')->assertOk()->assertJsonPath('photos.0.id', 42)->assertJsonPath('has_more', false);
        $this->getJson('/api/camera-photos?query=')->assertOk()->assertJsonPath('photos.0.id', 42);
        $this->getJson('/api/camera-photos?page=2')->assertOk()->assertExactJson(['photos' => [], 'has_more' => false]);
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => isset($request['titles'])
            && str_contains($request['titles'], 'File:Geography Zion National Park.jpg')
            && !isset($request['generator']) && !isset($request['gsrsearch']));
    }

    public function test_upstream_failures_are_safe_and_not_cached(): void
    {
        Http::fake(['https://commons.wikimedia.org/w/api.php*' => Http::sequence()
            ->push(['error' => 'provider-internal'], 500)
            ->push(['error' => 'provider-internal'], 429)
            ->push(['query' => ['pages' => []]], 200)]);
        $this->signIn();
        $this->getJson('/api/camera-photos?query=mountains')->assertStatus(503)->assertDontSee('provider-internal');
        $this->getJson('/api/camera-photos?query=mountains')->assertTooManyRequests()->assertDontSee('provider-internal');
        $this->getJson('/api/camera-photos?query=mountains')->assertOk()->assertJsonPath('has_more', false);
        Http::assertSentCount(3);
    }

    public function test_connection_and_shared_limit_are_friendly(): void
    {
        Http::fake(fn () => throw new ConnectionException('provider-internal'));
        $this->signIn();
        $this->getJson('/api/camera-photos?query=timeout')->assertStatus(503)->assertDontSee('provider-internal');
        for ($i = 0; $i < 60; $i++) RateLimiter::hit('camera:commons:minute', 60);
        $this->getJson('/api/camera-photos?query=quota')->assertTooManyRequests();
    }
}
