<?php

namespace App\Http\Controllers;

use App\Services\PlanEntitlements;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class CameraBackgroundController extends Controller
{
    private function authorizeUpload(Request $request): void
    {
        abort_unless(app(PlanEntitlements::class)->forUser($request->user())['camera']['custom_backgrounds'], 403, 'Your plan does not include custom camera backgrounds. Blur and the three prepared backgrounds are free.');
    }

    public function index(Request $request): array
    {
        return ['backgrounds' => DB::table('focus_camera_backgrounds')->where('user_id', $request->user()->id)->orderByDesc('created_at')->get(['id', 'created_at'])];
    }

    public function store(Request $request)
    {
        $this->authorizeUpload($request);
        $input = $request->validate(['image' => 'required|image|mimes:jpeg,png,webp|max:5120|dimensions:max_width=2048,max_height=2048']);
        abort_unless(function_exists('imagecreatefromstring'), 503, 'Image processing is not enabled on this server.');
        $source = imagecreatefromstring(file_get_contents($input['image']->getRealPath()));
        abort_unless($source, 422, 'Choose a readable image.');
        // Re-encoding strips metadata and never stores the supplied filename or SVG markup.
        ob_start();
        imagepng($source);
        $bytes = ob_get_clean();
        imagedestroy($source);
        $id = (string) Str::uuid();
        $path = 'camera-backgrounds/'.$request->user()->id.'/'.$id.'.png';
        DB::transaction(function () use ($request, $id, $path, $bytes) {
            DB::table('users')->where('id', $request->user()->id)->lockForUpdate()->firstOrFail();
            abort_if(DB::table('focus_camera_backgrounds')->where('user_id', $request->user()->id)->count() >= 20, 422, 'Remove a saved background before uploading another.');
            abort_unless(\App\Support\PrivateUploadStorage::disk()->put($path, $bytes), 503, 'Could not store the background.');
            try {
                DB::table('focus_camera_backgrounds')->insert(['id' => $id, 'user_id' => $request->user()->id, 'path' => $path, 'mime_type' => 'image/png', 'bytes' => strlen($bytes), 'created_at' => now(), 'updated_at' => now()]);
            } catch (\Throwable $exception) { \App\Support\PrivateUploadStorage::disk()->delete($path); throw $exception; }
        });
        return response()->json(['id' => $id], 201)->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, string $id)
    {
        $this->authorizeUpload($request);
        $row = DB::table('focus_camera_backgrounds')->where('id', $id)->where('user_id', $request->user()->id)->first();
        abort_unless($row && \App\Support\PrivateUploadStorage::disk()->exists($row->path), 404);
        return response(\App\Support\PrivateUploadStorage::disk()->get($row->path))->header('Content-Type', 'image/png')
            ->header('Cache-Control', 'private, no-store')->header('X-Content-Type-Options', 'nosniff');
    }

    public function destroy(Request $request, string $id)
    {
        $row = DB::table('focus_camera_backgrounds')->where('id', $id)->where('user_id', $request->user()->id)->first();
        abort_unless($row, 404);
        \App\Support\PrivateUploadStorage::disk()->delete($row->path);
        DB::table('focus_camera_backgrounds')->where('id', $id)->delete();
        return response()->noContent();
    }
}
