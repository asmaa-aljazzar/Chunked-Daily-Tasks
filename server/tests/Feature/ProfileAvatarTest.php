<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfileAvatarTest extends TestCase
{
    use RefreshDatabase;
    use \Tests\Support\CreatesStudyHost;

    private function picture(): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('picture.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5WQAAAAASUVORK5CYII='));
    }

    public function test_picture_is_private_replaceable_and_removable(): void
    {
        Storage::fake('local');
        $user=User::factory()->create();
        $stranger=User::factory()->create();
        $this->actingAs($user)->postJson('/api/user/avatar',['avatar'=>$this->picture()])->assertOk()->assertJsonStructure(['avatar_url']);
        $path=$user->fresh()->avatar_path;
        $url=$user->fresh()->avatar_url;
        $this->assertNotNull($url);
        $this->assertArrayNotHasKey('avatar_path',$user->fresh()->toArray());
        Storage::disk('local')->assertExists($path);
        $this->get($url)->assertOk()->assertHeader('Content-Type','image/png');
        $this->actingAs($stranger)->get($url)->assertNotFound();
        $this->actingAs($user)->postJson('/api/user/avatar',['avatar'=>$this->picture()])->assertOk();
        Storage::disk('local')->assertMissing($path);
        Storage::disk('local')->assertExists($user->fresh()->avatar_path);
        $path=$user->fresh()->avatar_path;
        $this->deleteJson('/api/user/avatar')->assertOk()->assertJson(['avatar_url'=>null]);
        Storage::disk('local')->assertMissing($path);
        $this->get($url)->assertNotFound();
    }

    public function test_room_picture_visibility_requires_active_membership(): void
    {
        Storage::fake('local');
        $host=$this->paidHost();
        $guest=User::factory()->create(['role'=>'user']);
        $this->actingAs($host)->postJson('/api/user/avatar',['avatar'=>$this->picture()])->assertOk();
        $url=$host->fresh()->avatar_url;
        $room=$this->postJson('/api/focus-rooms',['focus'=>25,'short'=>5,'long'=>15,'interval'=>4,'goal'=>4,'autoStart'=>false])->assertCreated()->json('invite');
        $this->actingAs($guest)->get($url)->assertNotFound();
        $this->postJson('/api/focus-rooms/'.$room.'/join')->assertOk()->assertJsonFragment(['avatar_url'=>$url]);
        $this->get($url)->assertOk();
        $this->deleteJson('/api/focus-rooms/'.$room.'/membership')->assertNoContent();
        $this->get($url)->assertNotFound();
    }

    public function test_disallowed_file_formats_are_rejected(): void
    {
        Storage::fake('local');
        $user=User::factory()->create();
        $this->actingAs($user)->postJson('/api/user/avatar',['avatar'=>UploadedFile::fake()->createWithContent('wrong.png','Not an image')])->assertUnprocessable();
        $this->postJson('/api/user/avatar',['avatar'=>UploadedFile::fake()->createWithContent('wrong.svg','<svg xmlns="http://www.w3.org/2000/svg"/>')])->assertUnprocessable();
        $this->assertNull($user->fresh()->avatar_path);
    }
}
