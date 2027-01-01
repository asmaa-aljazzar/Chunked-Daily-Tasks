<?php

use App\Http\Controllers\Rhythm\DayStructureController;
use App\Http\Controllers\Rhythm\ChunkController;
use App\Http\Controllers\Rhythm\ChunkSuggestionController;
use App\Http\Controllers\Rhythm\RhythmSwitchController;
use Illuminate\Support\Facades\Route;

// List available rhythm templates and load the user's currently active rhythm.
Route::get('/day-structures/templates', [DayStructureController::class, 'templates']);
Route::post('/day-structures/local-times', \App\Http\Controllers\Rhythm\LocalRhythmTimesController::class)->middleware('throttle:20,1');
Route::get('/day-structures/locations', [\App\Http\Controllers\Rhythm\LocalRhythmTimesController::class, 'locations'])->middleware('throttle:30,1');
Route::get('/day-structures/active', [DayStructureController::class, 'active']);
Route::put('/day-structures/dates/{date}', [\App\Http\Controllers\Rhythm\DayRhythmHistoryController::class, 'update'])->where('date', '[0-9]{4}-[0-9]{2}-[0-9]{2}');
Route::post('/day-structures/suggestions', [ChunkSuggestionController::class, 'forNewRhythm'])->middleware('throttle:10,1');
Route::post('/day-structures/switch/preview', [RhythmSwitchController::class, 'preview']);
Route::post('/day-structures/switch/suggest', [RhythmSwitchController::class, 'suggest'])->middleware('throttle:10,1');
Route::post('/day-structures/switch', [RhythmSwitchController::class, 'apply']);

// Create a rhythm from a template or activate one the user already owns.
Route::post('/day-structures/from-template', [
    DayStructureController::class,
    'storeFromTemplate',
]);

Route::patch('/day-structures/{day_structure}/activate', [
    DayStructureController::class,
    'activate',
]);

// Save the user's chosen chunk order for this rhythm.
Route::patch('/day-structures/{day_structure}/chunks/reorder', [
    ChunkController::class,
    'reorder',
]);

// Manage chunks within a specific rhythm owned by the signed-in user.
Route::post('/day-structures/{day_structure}/chunks/suggestions', ChunkSuggestionController::class)->middleware('throttle:10,1');
Route::patch('/day-structures/{day_structure}/time-ranges', [DayStructureController::class, 'updateTimeRanges']);
Route::patch('/day-structures/{day_structure}/chunks', [ChunkController::class, 'saveAll']);
Route::apiResource('day-structures.chunks', ChunkController::class)
    ->only(['index', 'store', 'show', 'update', 'destroy']);

// List, create, view, rename, or delete the user's day rhythms.
Route::apiResource('day-structures', DayStructureController::class)
    ->only(['index', 'show', 'store', 'update', 'destroy']);
