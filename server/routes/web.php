<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    if (config('app.serve_spa') && is_file(public_path('chunked-ui/index.html'))) {
        return response()->file(public_path('chunked-ui/index.html'), ['Cache-Control'=>'no-store','X-Content-Type-Options'=>'nosniff',...(config('app.beta_invite_only')?['X-Robots-Tag'=>'noindex, nofollow']:[])]);
    }
    return ['Laravel' => app()->version()];
});

Route::get('/api/health', function () {
    return response()->json([
        'message' => 'Hello from Laravel!'
    ]);
});

require __DIR__.'/auth.php';

// The hosted Vite app uses this same origin. Laravel API routes, verification
// URLs, uploads and infrastructure endpoints must never fall through to HTML.
Route::fallback(function (\Illuminate\Http\Request $request) {
    abort_unless(config('app.serve_spa') && is_file(public_path('chunked-ui/index.html'))
        && $request->isMethod('GET') && !$request->expectsJson()
        && !$request->is('api','api/*','sanctum','sanctum/*','storage','storage/*','up','chunked-ui','chunked-ui/*','assets','assets/*'),404);
    return response()->file(public_path('chunked-ui/index.html'), ['Cache-Control'=>'no-store','X-Content-Type-Options'=>'nosniff',...(config('app.beta_invite_only')?['X-Robots-Tag'=>'noindex, nofollow']:[])]);
});
