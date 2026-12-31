<?php

use App\Http\Controllers\Habits\HabitController;
use App\Http\Controllers\Habits\HabitIconController;
use App\Http\Controllers\Habits\HabitGuidanceController;
use Illuminate\Support\Facades\Route;

Route::get('habits', [HabitController::class, 'index']);
Route::post('habits', [HabitController::class, 'store']);
Route::patch('habits/reorder', [HabitController::class, 'reorder']);
Route::delete('habits/bulk', [HabitController::class, 'destroyMany']);
Route::post('habits/icon', HabitIconController::class)->middleware('throttle:12,1');
Route::put('habits/intention', [HabitGuidanceController::class, 'saveIntention']);
Route::get('habits/energy', [HabitGuidanceController::class, 'showCheckIn']);
Route::put('habits/energy', [HabitGuidanceController::class, 'saveCheckIn']);
Route::post('habits/advice', [HabitGuidanceController::class, 'advise']);
Route::patch('habits/{habit}', [HabitController::class, 'update'])->whereNumber('habit');
Route::delete('habits/{habit}', [HabitController::class, 'destroy'])->whereNumber('habit');
Route::put('habits/{habit}/check-in', [HabitController::class, 'checkIn'])->whereNumber('habit');
Route::put('habits/{habit}/freeze', [HabitController::class, 'freeze'])->whereNumber('habit');
Route::put('habits/freeze', [HabitController::class, 'freeze']);
