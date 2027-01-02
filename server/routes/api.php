<?php
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AiUsageController;
use App\Http\Controllers\Reflections\ReflectionController;
use App\Http\Controllers\Auth\SessionUserController;

Route::post('/public/contact', [\App\Http\Controllers\ContactMessageController::class,'store'])->middleware('throttle:5,1,contact-submit');

Route::get('/public/beta-access', [\App\Http\Controllers\BetaAccessController::class,'settings'])->middleware('throttle:60,1,beta-access-read');
Route::post('/public/beta-access', [\App\Http\Controllers\BetaAccessController::class,'requestAccess'])->middleware('throttle:5,1,beta-access-submit');

Route::get('/public/landing-decoration', [\App\Http\Controllers\Settings\LandingDecorationController::class, 'show'])->middleware('throttle:60,1,landing-decoration-read');

Route::post('/focus-room-media/webhook', [\App\Http\Controllers\RoomMediaController::class, 'webhook'])->middleware('throttle:600,1');
Route::post('/billing/stripe/webhook', [\App\Http\Controllers\Billing\SubscriptionController::class, 'webhook'])->middleware('throttle:120,1');
Route::post('/billing/paypal/webhook', [\App\Http\Controllers\Billing\PayPalController::class,'webhook'])->middleware('throttle:120,1');

Route::middleware(['auth:sanctum','betaAccess'])->group(function () {
    Route::get('/ai/usage', AiUsageController::class);
    Route::get('/user', SessionUserController::class);
    Route::post('/user/avatar', [SessionUserController::class,'uploadAvatar'])->middleware(['verified','throttle:10,1']);
    Route::delete('/user/avatar', [SessionUserController::class,'removeAvatar'])->middleware(['verified','throttle:10,1']);
    Route::get('/users/{user}/avatar', [SessionUserController::class,'avatar'])->middleware('verified')->whereNumber('user');
    Route::patch('/user/profile', [SessionUserController::class,'updateProfile'])->middleware(['verified','throttle:20,1']);
    Route::get('/user/appearance-testing', \App\Http\Controllers\Settings\AppearanceTestingController::class)->middleware(['verified','throttle:20,1']);
    Route::patch('/user/appearance-testing', [\App\Http\Controllers\Settings\AppearanceTestingController::class,'update'])->middleware(['verified','throttle:20,1']);
    Route::get('/user/birthday', [\App\Http\Controllers\Settings\BirthdayController::class, 'show'])->middleware('verified');
    Route::patch('/user/birthday', [\App\Http\Controllers\Settings\BirthdayController::class, 'update'])->middleware('verified');
    Route::get('/decorations', [\App\Http\Controllers\Settings\DecorationController::class, 'index'])->middleware('verified');
    Route::patch('/decorations/preference', [\App\Http\Controllers\Settings\DecorationController::class, 'preference'])->middleware('verified');
    Route::post('/decorations/design', \App\Http\Controllers\Settings\DecorationDesignController::class)->middleware(['verified','throttle:6,1']);
    Route::post('/decorations', [\App\Http\Controllers\Settings\DecorationController::class, 'store'])->middleware('verified');
    Route::put('/decorations/{decoration}', [\App\Http\Controllers\Settings\DecorationController::class, 'update'])->middleware('verified');
    Route::delete('/decorations/{decoration}', [\App\Http\Controllers\Settings\DecorationController::class, 'destroy'])->middleware('verified');
});

Route::prefix('admin')
    ->middleware(['auth:sanctum', 'betaAccess', 'adminOnly'])
    ->group(function () {
        require __DIR__.'/admin.php';
    });

Route::middleware(['auth:sanctum', 'betaAccess', 'userOnly', 'verified'])->group(function () {
    Route::get('/insights', \App\Http\Controllers\InsightsController::class);
    Route::get('/billing/plans', [\App\Http\Controllers\Billing\SubscriptionController::class, 'plans']);
    Route::get('/billing/paypal/options', [\App\Http\Controllers\Billing\PayPalController::class,'options']);
    Route::post('/billing/paypal/cosmetics/checkout', [\App\Http\Controllers\Billing\PayPalController::class,'cosmeticCheckout'])->middleware('throttle:6,1');
    Route::post('/billing/paypal/cosmetics/status', [\App\Http\Controllers\Billing\PayPalController::class,'cosmeticStatus'])->middleware('throttle:30,1');
    Route::post('/billing/paypal/subscription/checkout', [\App\Http\Controllers\Billing\PayPalController::class,'subscriptionCheckout'])->middleware('throttle:6,1');
    Route::get('/billing/paypal/subscription/status', [\App\Http\Controllers\Billing\PayPalController::class,'subscriptionStatus'])->middleware('throttle:30,1');
    Route::post('/billing/paypal/subscription/cancel', [\App\Http\Controllers\Billing\PayPalController::class,'cancelSubscription'])->middleware('throttle:6,1');
    Route::post('/billing/checkout', [\App\Http\Controllers\Billing\SubscriptionController::class, 'checkout'])->middleware('throttle:6,1');
    Route::post('/billing/cosmetics/checkout', [\App\Http\Controllers\Billing\CosmeticPurchaseController::class, 'checkout'])->middleware('throttle:6,1');
    Route::get('/billing/cosmetics/status', [\App\Http\Controllers\Billing\CosmeticPurchaseController::class, 'status'])->middleware('throttle:30,1');
    Route::post('/billing/sprout/checkout', [\App\Http\Controllers\Billing\CosmeticPurchaseController::class, 'checkout'])->middleware('throttle:6,1');
    Route::get('/billing/sprout/status', [\App\Http\Controllers\Billing\CosmeticPurchaseController::class, 'status'])->middleware('throttle:30,1');
    Route::post('/billing/portal', [\App\Http\Controllers\Billing\SubscriptionController::class, 'portal'])->middleware('throttle:6,1');
    Route::get('/focus-watch', [\App\Http\Controllers\FocusWatchController::class, 'show']);
    Route::put('/focus-watch', [\App\Http\Controllers\FocusWatchController::class, 'update'])->middleware('throttle:60,1');
    Route::get('/focus-history', [\App\Http\Controllers\FocusHistoryController::class, 'show']);
    Route::get('/focus-sounds', [\App\Http\Controllers\FocusSoundController::class, 'index']);
    Route::get('/focus-streaming/youtube', [\App\Http\Controllers\FocusStreamingController::class, 'youtube'])->middleware('throttle:6,1');
    Route::post('/focus-streaming/youtube/metadata', [\App\Http\Controllers\FocusStreamingController::class, 'metadata'])->middleware('throttle:12,1');
    Route::get('/focus-streaming/youtube/playlist', [\App\Http\Controllers\FocusStreamingController::class, 'playlist'])->middleware('throttle:20,1');
    Route::get('/focus-music/{track}', [\App\Http\Controllers\RoomMusicController::class, 'show'])
        ->where('track', '[a-z0-9][a-z0-9-]*\.(?:mp3|ogg|wav)');
    Route::get('/focus-sounds/{sound}', [\App\Http\Controllers\FocusSoundController::class, 'play'])
        ->whereIn('sound', ['window-rain', 'forest-wind', 'fireplace']);
    Route::delete('/focus-history/today', [\App\Http\Controllers\FocusHistoryController::class, 'resetToday']);
    Route::post('/focus-history', [\App\Http\Controllers\FocusHistoryController::class, 'store']);
    Route::prefix('focus-rooms')->controller(\App\Http\Controllers\StudyRoomController::class)->group(function () {
        Route::patch('/{invite}/background', 'background')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})');
        Route::post('/{invite}/background-file', 'uploadBackground')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->middleware('throttle:10,1');
        Route::get('/{invite}/background-file/{asset}', 'backgroundFile')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->whereUuid('asset');
        Route::patch('/{invite}/day-tasks', 'shareDayTasks')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})');
        Route::patch('/{invite}/profile-preview', 'profilePreview')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->middleware('throttle:30,1,room-profile-preview');
        Route::put('/{invite}/watch', 'watch')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->middleware('throttle:60,1');
        Route::get('/capabilities', 'capabilities');
        Route::get('/public', 'publicRooms')->middleware('throttle:30,1');
        Route::get('/{invite}/preview', 'preview')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->middleware('throttle:30,1');
        Route::post('/', 'store')->middleware('throttle:12,1,focus-create');
        Route::post('/{invite}/join', 'join')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->middleware('throttle:30,1,focus-join');
        Route::post('/{invite}/media/token', [\App\Http\Controllers\RoomMediaController::class, 'token'])->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->middleware('throttle:30,1');
        Route::post('/{invite}/media/leave', [\App\Http\Controllers\RoomMediaController::class, 'leave'])->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})');
        Route::get('/{invite}', 'show')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})');
        Route::patch('/{invite}/timer', 'timer')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})');
        Route::delete('/{invite}/membership', 'leave')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})');
        Route::delete('/{invite}/members/{member}', 'removeMember')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->whereNumber('member');
        Route::delete('/{invite}', 'close')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})');
        Route::patch('/{invite}/settings', 'permissions')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})');
        Route::patch('/{invite}/timer-settings', 'updateTimerSettings')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})');
        Route::put('/{invite}/tasks', 'tasks')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})');
        Route::post('/{invite}/messages', 'message')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->middleware('throttle:25,1,focus-chat');
        Route::post('/{invite}/voice', 'voice')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->middleware('throttle:100,1,focus-voice');
        Route::post('/{invite}/signals', 'signal')->where('invite', '(?:[A-Za-z0-9]{40}|[A-Z]{6})')->middleware('throttle:240,1,focus-signals');
    });
    Route::get('/camera-photos', [\App\Http\Controllers\CameraPhotoController::class, 'index'])->middleware('throttle:20,1,camera-photos');
    Route::get('/camera-photos/{id}', [\App\Http\Controllers\CameraPhotoController::class, 'show'])->where('id', '[1-9][0-9]{0,14}')->middleware('throttle:20,1,camera-photos');
    Route::get('/camera-backgrounds', [\App\Http\Controllers\CameraBackgroundController::class, 'index']);
    Route::post('/camera-backgrounds', [\App\Http\Controllers\CameraBackgroundController::class, 'store'])->middleware('throttle:10,1');
    Route::get('/camera-backgrounds/{id}', [\App\Http\Controllers\CameraBackgroundController::class, 'show'])->whereUuid('id');
    Route::delete('/camera-backgrounds/{id}', [\App\Http\Controllers\CameraBackgroundController::class, 'destroy'])->whereUuid('id');
    Route::post('/activity/visit', \App\Http\Controllers\ActivityStreakController::class);
    Route::get('/user/themes', [\App\Http\Controllers\Settings\UserSettingController::class, 'themes']);
    Route::patch('/user/settings/theme', [\App\Http\Controllers\Settings\UserSettingController::class, 'updateTheme']);
    Route::patch('/user/settings/chunk-countdown', [\App\Http\Controllers\Settings\UserSettingController::class, 'updateChunkCountdown']);
    Route::patch('/user/settings/navigation', [\App\Http\Controllers\Settings\UserSettingController::class, 'updateNavigation']);
    Route::get('/user/onboarding', [\App\Http\Controllers\Settings\OnboardingController::class, 'show']);
    Route::patch('/user/onboarding', [\App\Http\Controllers\Settings\OnboardingController::class, 'update']);
    Route::get('/user/settings/local-times', [\App\Http\Controllers\Settings\LocalTimePreferenceController::class, 'show']);
    Route::patch('/user/settings/local-times', [\App\Http\Controllers\Settings\LocalTimePreferenceController::class, 'update']);
    Route::prefix('reflections')->controller(ReflectionController::class)->group(function () {
        Route::get('/', 'index');
        Route::get('/check-in', 'checkIn');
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
