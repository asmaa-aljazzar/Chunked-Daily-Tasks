<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\UploadedFile;
use App\Models\User;
use Tests\TestCase;

class HostedWorkspaceTest extends TestCase
{
    use RefreshDatabase;
    public function test_hosted_frontend_deep_links_do_not_capture_api_or_health_routes(): void
    {
        $previous=public_path();
        $directory=sys_get_temp_dir().DIRECTORY_SEPARATOR.'chunked-spa-'.bin2hex(random_bytes(8));
        mkdir($directory);mkdir($directory.'/chunked-ui');
        file_put_contents($directory.'/chunked-ui/index.html','<!doctype html><html><body>Chunked SPA</body></html>');
        $this->app->usePublicPath($directory);
        try {
            config(['app.serve_spa'=>true]);
            foreach(['/','/beta-access','/register','/overview','/day/rhythms','/admin/beta-requests'] as $url) {
                $this->get($url)->assertOk()->assertHeader('Content-Type','text/html; charset=utf-8');
            }
            $this->getJson('/api/not-a-real-route')->assertNotFound();
            $this->get('/chunked-ui/missing-asset.js')->assertNotFound();
            $this->get('/up')->assertOk();
            $this->getJson('/api/health')->assertOk();
            config(['app.serve_spa'=>false]);
            $this->getJson('/')->assertOk()->assertJsonStructure(['Laravel']);
            $this->get('/beta-access')->assertNotFound();
        } finally {
            $this->app->usePublicPath($previous);
            unlink($directory.'/chunked-ui/index.html');rmdir($directory.'/chunked-ui');rmdir($directory);
        }
    }
    public function test_private_cloud_disk_upload_and_download_keep_user_authorization(): void
    {
        Storage::fake('s3');
        config(['filesystems.private_upload_disk'=>'s3']);
        $owner=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $other=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $png=base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==');
        $file=UploadedFile::fake()->createWithContent('sample.png',$png);
        $this->actingAs($owner)->postJson('/api/user/avatar',['avatar'=>$file])->assertOk();
        $path=$owner->fresh()->avatar_path;
        Storage::disk('s3')->assertExists($path);
        $url='/api/users/'.$owner->id.'/avatar';
        $this->get($url)->assertOk()->assertHeader('Content-Type','image/png')->assertStreamedContent($png);
        $this->actingAs($other)->get($url)->assertNotFound();
        $this->actingAs($owner)->deleteJson('/api/user/avatar')->assertOk();
        Storage::disk('s3')->assertMissing($path);
    }
}
