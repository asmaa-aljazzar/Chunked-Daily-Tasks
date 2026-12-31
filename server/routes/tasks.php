<?php

use App\Http\Controllers\Tasks\TaskController;
use App\Http\Controllers\Tasks\TaskSuggestionController;
use App\Http\Controllers\Tasks\GoalTaskSuggestionController;
use App\Http\Controllers\Tasks\TaskPlacementSuggestionController;
use App\Http\Controllers\Tasks\TaskChecklistItemController;
use Illuminate\Support\Facades\Route;

// List, create, view, update, or soft-delete the signed-in user's tasks.
Route::post('tasks/suggestions', TaskSuggestionController::class)->middleware('throttle:10,1');
Route::post('tasks/ideas', GoalTaskSuggestionController::class)->middleware('throttle:10,1');
Route::post('tasks/placement-suggestions', TaskPlacementSuggestionController::class)->middleware('throttle:10,1');
Route::post('tasks/carry-pinned', [TaskController::class, 'carryPinned']);
Route::patch('tasks/review', [TaskController::class, 'review']);
Route::patch('tasks/reorder', [TaskController::class, 'reorder']);
Route::patch('tasks/restore', [TaskController::class, 'restoreRecent']);
Route::patch('tasks/{task}/checklist/reorder', [TaskController::class, 'reorderChecklist'])->whereNumber('task');
Route::patch('tasks/{task}/checklist/{item}', [TaskChecklistItemController::class, 'update'])->whereNumber('task')->whereNumber('item');

Route::apiResource('tasks', TaskController::class)
    ->only(['index', 'store', 'show', 'update', 'destroy']);
