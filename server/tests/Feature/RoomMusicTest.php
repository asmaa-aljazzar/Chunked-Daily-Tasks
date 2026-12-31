<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Tests\TestCase;

class RoomMusicTest extends TestCase
{
    use RefreshDatabase;

    private string $musicDirectory;

    protected function setUp(): void
    {
        parent::setUp();
        $this->musicDirectory = storage_path('framework/testing/room-music-'.Str::uuid());
        File::ensureDirectoryExists($this->musicDirectory);
        config(['focus_music.directory' => $this->musicDirectory]);
        // A short silent PCM fixture verifies file delivery without including music.
        File::put($this->musicDirectory.'/test-lofi.wav',
            'RIFF'.pack('V', 2036).'WAVEfmt '.pack('VvvVVvv', 16, 1, 1, 8000, 16000, 2, 16)
            .'data'.pack('V', 2000).str_repeat("\0", 2000));
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->musicDirectory);
        parent::tearDown();
    }

    public function test_installed_music_is_available_to_free_users_and_supports_range_requests(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->getJson('/api/focus-sounds')->assertOk()->assertJsonFragment([
            'id' => 'lofi-test-lofi.wav', 'label' => 'Test Lofi', 'type' => 'audio',
            'category' => 'music', 'premium' => false, 'path' => '/api/focus-music/test-lofi.wav',
        ]);
        $track = collect($this->getJson('/api/focus-sounds')->assertOk()->json('sounds'))->firstWhere('id', 'lofi-test-lofi.wav');
        $this->assertNotEmpty($track['version']);
        $response = $this->get('/api/focus-music/test-lofi.wav')->assertOk();
        $this->assertStringContainsString('max-age=86400', $response->headers->get('Cache-Control'));
        $this->assertStringContainsString('private', $response->headers->get('Cache-Control'));
        $this->assertNotEmpty($response->headers->get('Last-Modified'));
        $this->get('/api/focus-music/test-lofi.wav')->assertOk()
            ->assertHeader('Content-Type', 'audio/wav')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->get('/api/focus-music/test-lofi.wav', ['Range' => 'bytes=0-43'])
            ->assertStatus(206)->assertHeader('Content-Range', 'bytes 0-43/2044');
    }

    public function test_missing_and_invalid_files_are_not_offered(): void
    {
        File::put($this->musicDirectory.'/empty.mp3', '');
        File::put($this->musicDirectory.'/not-a-track.txt', 'text');
        File::put($this->musicDirectory.'/invalid_name.wav', 'invalid');
        File::delete($this->musicDirectory.'/test-lofi.wav');
        $user = User::factory()->create(['role' => 'user']);
        $tracks = $this->actingAs($user)->getJson('/api/focus-sounds')->assertOk()->json('sounds');
        $this->assertSame([], array_values(array_filter($tracks, fn ($track) => ($track['category'] ?? null) === 'music')));
        $this->get('/api/focus-music/test-lofi.wav')->assertNotFound();
        $this->get('/api/focus-music/empty.mp3')->assertNotFound();
        $this->get('/api/focus-music/not-a-track.txt')->assertNotFound();
    }

    public function test_original_lofi_tracks_are_listed_and_streamed_from_local_files(): void
    {
        config(['focus_music.directory' => resource_path('focus-music')]);
        $user = User::factory()->create(['role' => 'user']);
        $sounds = $this->actingAs($user)->getJson('/api/focus-sounds')->assertOk()->json('sounds');
        foreach (['moonlit-dragon.wav', 'rainy-notebook.wav', 'sunlit-cafe.wav', 'window-seat.wav', 'night-train.wav', 'cloud-library.wav'] as $file) {
            $track = collect($sounds)->firstWhere('id', 'lofi-'.$file);
            $this->assertNotNull($track);
            $this->assertSame('music', $track['category']);
            $this->assertSame('lofi', $track['genre']);
            $this->assertTrue($track['original']);
            $this->assertFalse($track['premium']);
            $this->assertSame('/api/focus-music/'.$file, $track['path']);
            $this->get($track['path'], ['Range' => 'bytes=0-43'])->assertStatus(206)->assertHeader('Content-Type', 'audio/wav');
        }
        foreach ([
            'tiger-rag-1918.ogg' => '9680d639b595f615294528be2e808fdf5a8c0d2e',
            'st-louis-blues-1921.ogg' => 'abf1ddac1f45a7d927ee496eb938cc21c6d79f70',
        ] as $file => $hash) {
            $track = collect($sounds)->firstWhere('id', 'lofi-'.$file);
            $this->assertNotNull($track);
            $this->assertSame('jazz', $track['genre']);
            $this->assertSame('Public domain (US)', $track['rights']);
            $this->assertStringStartsWith('https://commons.wikimedia.org/wiki/File:', $track['source_url']);
            $this->assertSame($hash, sha1_file(resource_path('focus-music/'.$file)));
            $this->get($track['path'], ['Range' => 'bytes=0-43'])->assertStatus(206)->assertHeader('Content-Type', 'audio/ogg');
        }
        $this->assertNotNull(collect($sounds)->firstWhere('id', 'ghibli-symphonic'));
        $this->assertNotNull(collect($sounds)->firstWhere('id', 'spirited-away'));
    }

    public function test_music_requires_authentication(): void
    {
        $this->getJson('/api/focus-music/test-lofi.wav')->assertUnauthorized();
    }
}
