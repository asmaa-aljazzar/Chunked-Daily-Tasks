<?php

namespace App\Http\Controllers;

use App\Support\ActivityDays;
use App\Support\FocusHistory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FocusHistoryController extends Controller
{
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
        $user = $request->user();
        $today = ActivityDays::today($user);
        $ranges = ['week' => $today->startOfWeek(), 'month' => $today->startOfMonth(), 'year' => $today->startOfYear()];
        $rows = DB::table('focus_sessions')->where('user_id', $user->id)->where('status', 'completed')
            ->whereBetween('planned_date', [$ranges['week']->min($ranges['year'])->toDateString(), $today->toDateString()])
            ->selectRaw('planned_date, SUM(focused_seconds) AS seconds')->groupBy('planned_date')->get();

        return collect($ranges)->map(fn ($start) => (int) $rows->filter(fn ($row) => $row->planned_date >= $start->toDateString())->sum('seconds'));
    }
}
