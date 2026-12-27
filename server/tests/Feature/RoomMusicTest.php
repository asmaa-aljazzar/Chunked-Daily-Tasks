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

    public function test_music_requires_authentication(): void
    {
        $this->getJson('/api/focus-music/test-lofi.wav')->assertUnauthorized();
    }
}
