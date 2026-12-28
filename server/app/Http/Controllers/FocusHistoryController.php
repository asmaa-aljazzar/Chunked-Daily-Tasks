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

    private function overview(Request $request)
    {
        $user = $request->user();
        $today = ActivityDays::today($user);
        $period = $request->input('period');
        $year = (int) $request->input('year', $today->year);
        $month = (int) $request->input('month', $today->month);
        // The statistics selector begins in the year the account was created,
        // even if the member has not recorded a focus session yet.
        $firstYear = min($today->year, $user->created_at?->copy()->setTimezone($today->timezoneName)->year ?? $today->year);
        $request->validate(['year' => 'sometimes|integer|min:'.$firstYear.'|max:'.$today->year]);
        if ($period === 'month' && $year === $today->year && $month > $today->month) {
            throw \Illuminate\Validation\ValidationException::withMessages(['month' => 'Choose a month that has started.']);
        }

        $start = match ($period) {
            'week' => $today->subDays(6),
            'month' => $today->setDate($year, $month, 1),
            'year' => $today->setDate($year, 1, 1),
        };
        $end = match ($period) {
            'week' => $today,
            'month' => $start->endOfMonth(),
            'year' => $start->endOfYear(),
        };
        $query = DB::table('focus_sessions')->where('user_id', $user->id)
            ->where('status', 'completed')->where('planned_date', '<=', $today->toDateString());
        $rows = (clone $query)->whereBetween('planned_date', [$start->toDateString(), $end->toDateString()])
            ->selectRaw('planned_date, SUM(focused_seconds) AS seconds')->groupBy('planned_date')->get();
        $daily = $rows->keyBy('planned_date');
        $series = [];
        if ($period === 'year') {
            $monthly = $rows->groupBy(fn ($row) => substr($row->planned_date, 0, 7));
            for ($i = 0; $i < 12; $i++) {
                $date = $start->addMonths($i)->toDateString();
                $series[] = ['date' => $date, 'seconds' => (int) ($monthly->get(substr($date, 0, 7))?->sum('seconds') ?? 0)];
            }
        } else {
            for ($day = $start; $day->lte($end); $day = $day->addDay()) {
                $date = $day->toDateString();
                $series[] = ['date' => $date, 'seconds' => (int) ($daily->get($date)?->seconds ?? 0)];
            }
        }
        $total = (int) $rows->sum('seconds');
        $activeDays = $rows->filter(fn ($row) => $row->seconds > 0)->count();
        $best = $rows->filter(fn ($row) => $row->seconds > 0)->sortByDesc('seconds')->first();

        return [
            'period' => $period, 'today' => $today->toDateString(), 'timezone' => $today->timezoneName,
            'start_date' => $start->toDateString(), 'end_date' => $end->toDateString(),
            'first_year' => $firstYear,
            'series' => $series, 'total_seconds' => $total, 'active_days' => $activeDays,
            'average_seconds' => $activeDays ? (int) round($total / $activeDays) : 0,
            'best_day' => $best ? ['date' => $best->planned_date, 'seconds' => (int) $best->seconds] : null,
        ];
    }

    public function show(Request $request)
    {
        $request->validate([
            'daily' => 'sometimes|boolean',
            'period' => 'sometimes|in:week,month,year',
            'year' => 'sometimes|integer|min:1900|max:9999',
            'month' => 'sometimes|integer|min:1|max:12',
        ]);
        if ($request->filled('period')) return $this->overview($request);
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
