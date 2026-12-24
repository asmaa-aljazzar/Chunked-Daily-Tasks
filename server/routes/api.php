<?php
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AiUsageController;
use App\Http\Controllers\Reflections\ReflectionController;
use App\Http\Controllers\Auth\SessionUserController;

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/ai/usage', AiUsageController::class);
    Route::get('/user', SessionUserController::class);
    Route::get('/user/birthday', [\App\Http\Controllers\Settings\BirthdayController::class, 'show'])->middleware('verified');
    Route::patch('/user/birthday', [\App\Http\Controllers\Settings\BirthdayController::class, 'update'])->middleware('verified');
});

Route::prefix('admin')
    ->middleware(['auth:sanctum', 'adminOnly'])
    ->group(function () {
        require __DIR__.'/admin.php';
    });

Route::middleware(['auth:sanctum', 'userOnly', 'verified'])->group(function () {
    Route::get('/focus-history', [\App\Http\Controllers\FocusHistoryController::class, 'show']);
    Route::get('/focus-sounds', [\App\Http\Controllers\FocusSoundController::class, 'index']);
    Route::get('/focus-sounds/{sound}', [\App\Http\Controllers\FocusSoundController::class, 'play'])
        ->whereIn('sound', ['window-rain', 'forest-wind', 'fireplace']);
    Route::post('/focus-history', [\App\Http\Controllers\FocusHistoryController::class, 'store']);
    Route::prefix('focus-rooms')->controller(\App\Http\Controllers\FocusRoomController::class)->group(function () {
        Route::post('/', 'store')->middleware('throttle:12,1,focus-create');
        Route::post('/{invite}/join', 'join')->where('invite', '[A-Za-z0-9]{40}')->middleware('throttle:30,1,focus-join');
        Route::get('/{invite}', 'show')->where('invite', '[A-Za-z0-9]{40}');
        Route::patch('/{invite}/timer', 'timer')->where('invite', '[A-Za-z0-9]{40}');
        Route::delete('/{invite}/membership', 'leave')->where('invite', '[A-Za-z0-9]{40}');
        Route::delete('/{invite}', 'close')->where('invite', '[A-Za-z0-9]{40}');
        Route::patch('/{invite}/settings', 'permissions')->where('invite', '[A-Za-z0-9]{40}');
        Route::patch('/{invite}/timer-settings', 'updateTimerSettings')->where('invite', '[A-Za-z0-9]{40}');
        Route::put('/{invite}/tasks', 'tasks')->where('invite', '[A-Za-z0-9]{40}');
        Route::post('/{invite}/messages', 'message')->where('invite', '[A-Za-z0-9]{40}')->middleware('throttle:25,1,focus-chat');
        Route::post('/{invite}/voice', 'voice')->where('invite', '[A-Za-z0-9]{40}')->middleware('throttle:100,1,focus-voice');
        Route::post('/{invite}/signals', 'signal')->where('invite', '[A-Za-z0-9]{40}')->middleware('throttle:240,1,focus-signals');
    });
    Route::post('/activity/visit', \App\Http\Controllers\ActivityStreakController::class);
    Route::get('/user/themes', [\App\Http\Controllers\Settings\UserSettingController::class, 'themes']);
    Route::patch('/user/settings/theme', [\App\Http\Controllers\Settings\UserSettingController::class, 'updateTheme']);
    Route::patch('/user/settings/navigation', [\App\Http\Controllers\Settings\UserSettingController::class, 'updateNavigation']);
    Route::get('/user/settings/local-times', [\App\Http\Controllers\Settings\LocalTimePreferenceController::class, 'show']);
    Route::patch('/user/settings/local-times', [\App\Http\Controllers\Settings\LocalTimePreferenceController::class, 'update']);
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
