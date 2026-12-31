<?php

use App\Http\Controllers\Admin\OverviewController;
use App\Http\Controllers\Admin\PlanController;
use App\Http\Controllers\Admin\ThemeController;
use App\Http\Controllers\Admin\ThemePaletteController;
use App\Http\Controllers\Admin\UserController;
use Illuminate\Support\Facades\Route;

Route::middleware([\App\Http\Middleware\VerifyAdminReviewAccess::class])->group(function () {
    Route::get('/feedback',[\App\Http\Controllers\ContactMessageController::class,'index'])->middleware('throttle:60,1,admin-feedback-read');
    Route::patch('/feedback/{contactMessage}',[\App\Http\Controllers\ContactMessageController::class,'update'])->whereNumber('contactMessage')->middleware('throttle:30,1,admin-feedback-review');
    Route::get('/beta-requests',[\App\Http\Controllers\BetaAccessController::class,'index'])->middleware('throttle:60,1,admin-beta-read');
    Route::post('/beta-requests/{id}/approve',[\App\Http\Controllers\BetaAccessController::class,'approve'])->whereNumber('id')->middleware('throttle:30,1,admin-beta-review');
    Route::post('/beta-requests/{id}/decline',[\App\Http\Controllers\BetaAccessController::class,'decline'])->whereNumber('id')->middleware('throttle:30,1,admin-beta-review');
});

Route::get('/overview', [OverviewController::class, 'index']);
Route::get('/users', [UserController::class, 'index']);
Route::get('plans/options', [PlanController::class, 'options']);
Route::apiResource('plans', PlanController::class)
    ->only(['index', 'store', 'show', 'update']);
Route::patch('themes/bulk', [ThemeController::class, 'bulk']);
Route::apiResource('themes', ThemeController::class)
    ->only(['index', 'store', 'show', 'update', 'destroy']);
Route::post('themes/suggest-palette', ThemePaletteController::class);
Route::get('decorations', [\App\Http\Controllers\Settings\DecorationController::class, 'adminIndex']);
Route::post('decorations', [\App\Http\Controllers\Settings\DecorationController::class, 'adminStore']);
Route::put('decorations/{decoration}', [\App\Http\Controllers\Settings\DecorationController::class, 'adminUpdate']);
Route::patch('decorations/{decoration}/landing', [\App\Http\Controllers\Settings\LandingDecorationController::class, 'update']);

Route::get('/rooms', [\App\Http\Controllers\Admin\OperationsController::class, 'rooms']);
Route::delete('/rooms/{room}', [\App\Http\Controllers\Admin\OperationsController::class, 'closeRoom'])->middleware('throttle:10,1');
Route::get('/users/{user}', [\App\Http\Controllers\Admin\OperationsController::class, 'user']);
Route::get('/system', [\App\Http\Controllers\Admin\OperationsController::class, 'system']);
