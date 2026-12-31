<?php

namespace App\Http\Controllers;

use App\Support\ActivityDays;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ActivityStreakController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $today = ActivityDays::today($user);
        $date = $today->toDateString();
        DB::table('daily_visits')->insertOrIgnore(['user_id' => $user->id, 'visited_on' => $date]);

        $visits = DB::table('daily_visits')->where('user_id', $user->id)->orderByDesc('visited_on')->pluck('visited_on');
        $first = $today;
        foreach ($visits as $visitedOn) {
            if ($visitedOn !== $first->toDateString()) break;
            $first = $first->subDay();
        }
        $first = $first->addDay();
        $habitDays = DB::table('habit_completions')->join('habits', 'habits.id', '=', 'habit_completions.habit_id')
            ->where('habits.user_id', $user->id)->where('completed_on_time', true)
            ->whereBetween('completed_on', [$first->toDateString(), $date])->distinct()->pluck('completed_on');
        $taskDays = $user->tasks()->whereBetween('completed_at', [$first->utc(), $today->addDay()->utc()])
            ->get(['completed_at'])->map(fn ($task) => $task->completed_at->copy()->setTimezone($today->timezone)->toDateString());
        $completed = $habitDays->merge($taskDays)->unique()->all();

        return response()->json([
            'today' => $date,
            'streak' => ActivityDays::streak($today, $completed),
            'completed_today' => in_array($date, $completed, true),
            'resets_at' => $today->addDay()->toIso8601String(),
        ]);
    }
}
