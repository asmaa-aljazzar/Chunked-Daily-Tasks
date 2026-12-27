<?php

use App\Http\Controllers\Admin\OverviewController;
use App\Http\Controllers\Admin\PlanController;
use App\Http\Controllers\Admin\ThemeController;
use App\Http\Controllers\Admin\ThemePaletteController;
use App\Http\Controllers\Admin\UserController;
use Illuminate\Support\Facades\Route;

Route::get('/overview', [OverviewController::class, 'index']);
Route::get('/users', [UserController::class, 'index']);
Route::get('plans/options', [PlanController::class, 'options']);
Route::apiResource('plans', PlanController::class)
    ->only(['index', 'store', 'show', 'update']);
Route::patch('themes/bulk', [ThemeController::class, 'bulk']);
Route::apiResource('themes', ThemeController::class)
    ->only(['index', 'store', 'show', 'update']);
Route::post('themes/suggest-palette', ThemePaletteController::class);
Route::get('decorations', [\App\Http\Controllers\Settings\DecorationController::class, 'adminIndex']);
Route::post('decorations', [\App\Http\Controllers\Settings\DecorationController::class, 'adminStore']);
Route::put('decorations/{decoration}', [\App\Http\Controllers\Settings\DecorationController::class, 'adminUpdate']);
