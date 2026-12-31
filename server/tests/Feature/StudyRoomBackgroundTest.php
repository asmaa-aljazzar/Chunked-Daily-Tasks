<?php

namespace Tests\Feature;

use App\Models\FocusRoom;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\CreatesStudyHost;
use Tests\TestCase;

class StudyRoomBackgroundTest extends TestCase
{
    use RefreshDatabase, CreatesStudyHost;
    private array $timer = ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false];

    public function test_only_the_owner_changes_the_shared_scene_and_changes_do_not_restart_media(): void
    {
        $owner = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $created = $this->actingAs($owner)->postJson('/api/focus-rooms', $this->timer)->assertCreated();
        $url = '/api/focus-rooms/'.$created->json('invite');
        $epoch = $created->json('media.epoch');
        $this->actingAs($guest)->postJson($url.'/join')->assertOk();
        $this->patchJson($url.'/background', ['preset' => 'rainy-motion'])->assertForbidden();
        $changed = $this->actingAs($owner)->patchJson($url.'/background', ['preset' => 'rainy-motion'])->assertOk();
        $this->assertSame(['preset' => 'rainy-motion'], $changed->json('background'), $changed->getContent());
        $changed->assertJsonPath('media.epoch', $epoch);
        $this->actingAs($guest)->getJson($url)->assertOk()->assertJsonPath('background.preset', 'rainy-motion');
        $fixed = FocusRoom::where('is_fixed', true)->firstOrFail();
        $this->postJson('/api/focus-rooms/'.$fixed->invite.'/join')->assertOk();
        $this->patchJson('/api/focus-rooms/'.$fixed->invite.'/background', ['preset' => 'theme'])->assertForbidden();
    }

    public function test_background_links_are_validated_instead_of_accepting_arbitrary_embeds_or_local_blob_urls(): void
    {
        $owner = $this->paidHost();
        $invite = $this->actingAs($owner)->postJson('/api/focus-rooms', $this->timer)->assertCreated()->json('invite');
        $url = '/api/focus-rooms/'.$invite.'/background';
        foreach (['javascript:alert(1)', 'blob:local-image', 'http://example.com/photo.png', 'https://user:password@example.com/photo.png'] as $link) $this->patchJson($url, ['type' => 'image', 'url' => $link])->assertUnprocessable();
        $this->patchJson($url, ['preset' => 'not-a-preset'])->assertUnprocessable();
        $this->patchJson($url, ['type' => 'youtube', 'url' => 'https://example.com/embed/anything'])->assertUnprocessable();
        $this->patchJson($url, ['type' => 'image', 'url' => 'https://example.com/photo.png'])->assertOk()->assertJsonPath('background.url', 'https://example.com/photo.png');
    }

    public function test_uploaded_room_images_are_reencoded_and_shared_only_with_current_members(): void
    {
        if (!function_exists('imagecreatefromstring')) $this->markTestSkipped('PHP GD is required for actual image re-encoding.');
        Storage::fake('local');
        $owner = $this->paidHost();
        $guest = User::factory()->create(['role' => 'user']);
        $invite = $this->actingAs($owner)->postJson('/api/focus-rooms', $this->timer)->assertCreated()->json('invite');
        $url = '/api/focus-rooms/'.$invite;
        $response = $this->post($url.'/background-file', ['file' => UploadedFile::fake()->image('private-photo.jpg', 120, 80)], ['Accept' => 'application/json'])->assertOk();
        $imageUrl = $response->json('background.url');
        $this->get($imageUrl)->assertOk()->assertHeader('Content-Type', 'image/png')->assertHeader('Cache-Control', 'no-store, private');
        $this->actingAs($guest)->getJson($imageUrl)->assertNotFound();
        $this->postJson($url.'/join')->assertOk();
        $this->get($imageUrl)->assertOk();
        $this->post($url.'/background-file', ['file' => UploadedFile::fake()->image('replacement.jpg')], ['Accept' => 'application/json'])->assertForbidden();
        $this->actingAs($owner)->patchJson($url.'/background', ['preset' => 'theme'])->assertOk();
        $this->getJson($imageUrl)->assertNotFound();
    }

    public function test_custom_camera_image_uploads_work_with_the_local_php_image_extension(): void
    {
        if (!function_exists('imagecreatefromstring')) $this->markTestSkipped('PHP GD is required.');
        Storage::fake('local');
        $owner = $this->paidHost();
        $id = $this->actingAs($owner)->post('/api/camera-backgrounds', ['image' => UploadedFile::fake()->image('camera.jpg', 100, 100)], ['Accept' => 'application/json'])->assertCreated()->json('id');
        $this->get('/api/camera-backgrounds/'.$id)->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->deleteJson('/api/camera-backgrounds/'.$id)->assertNoContent();
    }
}
