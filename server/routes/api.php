<?php
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AiUsageController;
use App\Http\Controllers\Reflections\ReflectionController;
use App\Http\Controllers\Auth\SessionUserController;

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/ai/usage', AiUsageController::class);
    Route::get('/user', SessionUserController::class);
});

Route::prefix('admin')
    ->middleware(['auth:sanctum', 'adminOnly'])
    ->group(function () {
        require __DIR__.'/admin.php';
    });

Route::middleware(['auth:sanctum', 'userOnly', 'verified'])->group(function () {
    Route::post('/activity/visit', \App\Http\Controllers\ActivityStreakController::class);
    Route::get('/user/themes', [\App\Http\Controllers\Settings\UserSettingController::class, 'themes']);
    Route::patch('/user/settings/theme', [\App\Http\Controllers\Settings\UserSettingController::class, 'updateTheme']);
    Route::patch('/user/settings/navigation', [\App\Http\Controllers\Settings\UserSettingController::class, 'updateNavigation']);
    Route::prefix('reflections')->controller(ReflectionController::class)->group(function () {
        Route::get('/', 'index');
        Route::get('/calendar', 'calendar');
        Route::get('/days/{date}', 'day')->where('date', '[0-9]{4}-[0-9]{2}-[0-9]{2}');
        Route::get('/pages/{id}', 'show')->whereNumber('id');
        Route::post('/pages', 'save');
        Route::put('/pages/{id}', 'save')->whereNumber('id');
        Route::patch('/ai-mode', 'mode');
        Route::post('/energy-suggestion', 'energy');
    });
    require __DIR__ . '/rhythm.php';
    require __DIR__ . '/tasks.php';
    require __DIR__ . '/goals.php';
    require __DIR__ . '/habits.php';
});
