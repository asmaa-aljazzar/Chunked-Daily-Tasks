<?php

namespace App\Http\Controllers;

use App\Support\ActivityDays;
use App\Support\FocusHistory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FocusHistoryController extends Controller
{
    public function resetToday(Request $request)
    {
        $user = $request->user();
        $date = ActivityDays::today($user)->toDateString();
        DB::transaction(function () use ($user, $date) {
            DB::table('users')->where('id', $user->id)->lockForUpdate()->first();
            $plans = DB::table('focus_sessions')->where('user_id', $user->id)->where('planned_date', $date)->pluck('focus_plan_id');
            DB::table('focus_sessions')->where('user_id', $user->id)->where('planned_date', $date)->delete();
            DB::table('focus_plans')->where('user_id', $user->id)->whereIn('id', $plans)->whereDoesntExist(function ($query) { $query->selectRaw('1')->from('focus_sessions')->whereColumn('focus_sessions.focus_plan_id', 'focus_plans.id'); })->delete();
        });
        return response()->noContent();
    }
    public function store(Request $request)
    {
        $input = $request->validate([
            'key' => 'required|uuid',
            'seconds' => 'required|integer|min:1|max:7200',
            'ended_at' => 'required|integer|min:0|max:'.(now()->timestamp + 60),
        ]);
        FocusHistory::record($request->user(), $input['key'], $input['seconds'], min(now()->timestamp, $input['ended_at']));
        return response()->noContent();
    }

    public function show(Request $request)
    {
        $request->validate(['daily' => 'sometimes|boolean']);
        $includeDaily = $request->boolean('daily');
        $user = $request->user();
        $today = ActivityDays::today($user);
        $ranges = ['week' => $today->startOfWeek(), 'month' => $today->startOfMonth(), 'year' => $today->startOfYear()];
        $dailyStart = $today->subDays(6);
        $queryStart = $ranges['week']->min($ranges['year']);
        if ($includeDaily) $queryStart = $queryStart->min($dailyStart);
        $rows = DB::table('focus_sessions')->where('user_id', $user->id)->where('status', 'completed')
            ->whereBetween('planned_date', [$queryStart->toDateString(), $today->toDateString()])
            ->selectRaw('planned_date, SUM(focused_seconds) AS seconds')->groupBy('planned_date')->get();

        $totals = collect($ranges)->map(fn ($start) => (int) $rows->filter(fn ($row) => $row->planned_date >= $start->toDateString())->sum('seconds'))->all();
        if (!$includeDaily) return $totals;

        $byDate = $rows->keyBy('planned_date');
        return [...$totals, 'today' => $today->toDateString(), 'timezone' => $today->timezoneName,
            'daily' => collect(range(0, 6))->map(function ($offset) use ($dailyStart, $byDate) {
                $date = $dailyStart->addDays($offset)->toDateString();
                return ['date' => $date, 'seconds' => (int) ($byDate->get($date)?->seconds ?? 0)];
            })->all()];
    }
}
