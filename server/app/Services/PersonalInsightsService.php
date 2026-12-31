<?php

namespace App\Services;

use App\Models\User;
use App\Support\ActivityDays;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class PersonalInsightsService
{
    // Full, completed calendar days in the saved timezone; no half-day comparisons.
    public function forUser(User $user, int $days): array
    {
        $today = ActivityDays::today($user);
        $end = $today->subDay();
        $start = $today->subDays($days);
        $previousStart = $start->subDays($days);
        $previousEnd = $start->subDay();
        $timezone = $today->timezoneName;
        $dateRange = [$previousStart->toDateString(), $end->toDateString()];
        $boundaries = [$previousStart->setTimezone('UTC'), $today->setTimezone('UTC')];
        $joined = CarbonImmutable::instance($user->created_at)->setTimezone($timezone)->startOfDay();
        $daily = [];
        for ($date = $previousStart; $date->lte($end); $date = $date->addDay()) {
            $daily[$date->toDateString()] = ['focus_seconds' => 0, 'focus_sessions' => 0, 'planned' => 0, 'completed' => 0, 'habit_due' => 0, 'habit_done' => 0, 'frozen' => 0, 'reflected' => false];
        }
        $heatmap = array_fill(0, 7, array_fill(0, 4, 0)); // Mon-Sun, four local start-time bands.
        $bandSessions = array_fill(0, 4, 0);
        $bandDates = array_fill(0, 4, []);
        $sessions = DB::table('focus_sessions')->where('user_id', $user->id)->where('status', 'completed')
            ->where('focused_seconds', '>', 0)
            ->where(function ($query) use ($boundaries, $dateRange) {
                $query->where(fn ($starts) => $starts->where('started_at', '>=', $boundaries[0])->where('started_at', '<', $boundaries[1]))
                    ->orWhere(fn ($missing) => $missing->whereNull('started_at')->whereBetween('planned_date', $dateRange));
            })
            ->get(['planned_date', 'started_at', 'ended_at', 'focused_seconds']);
        foreach ($sessions as $session) {
            $local = $session->started_at ? CarbonImmutable::parse($session->started_at, 'UTC')->setTimezone($timezone) : null;
            $date = $local?->toDateString() ?? (string) $session->planned_date;
            if (!isset($daily[$date])) continue;
            $seconds = (int) $session->focused_seconds;
            // Reject inconsistent session metadata, rather than misattributing
            // historic time to the date of a later database update.
            if ($seconds > 7200 || ($local && (!$session->ended_at || $local->utc()->diffInSeconds(CarbonImmutable::parse($session->ended_at, 'UTC')) < $seconds))) continue;
            $daily[$date]['focus_seconds'] += $seconds;
            $daily[$date]['focus_sessions']++;
            if ($date < $start->toDateString() || !$local) continue;

            $band = intdiv($local->hour, 6);
            $heatmap[$local->dayOfWeekIso - 1][$band] += $seconds;
            $bandSessions[$band]++;
            $bandDates[$band][$local->toDateString()] = true;
        }
        $priorities = array_fill_keys(['high', 'medium', 'low'], ['planned' => 0, 'completed' => 0]);
        $chunks = [];
        foreach ($user->tasks()->whereBetween('planned_date', $dateRange)->get(['planned_date', 'completed_at', 'priority', 'chunk_name_snapshot']) as $task) {
            $date = $task->planned_date->toDateString();
            $current = $date >= $start->toDateString();
            $cutoff = $current ? $today : $start;
            $completed = (int) ($task->completed_at && $task->completed_at->lt($cutoff));
            $daily[$date]['planned']++;
            $daily[$date]['completed'] += $completed;
            if (!$current) continue;
            $priority = $task->priority;
            if (isset($priorities[$priority])) {
                $priorities[$priority]['planned']++;
                $priorities[$priority]['completed'] += $completed;
            }
            $name = $task->chunk_name_snapshot ?: null;
            $key = $name === null ? 'unassigned' : 'name:'.$name;
            $chunks[$key] ??= ['name' => $name, 'planned' => 0, 'completed' => 0];
            $chunks[$key]['planned']++;
            $chunks[$key]['completed'] += $completed;
        }
        // Historical check-ins retain their recorded target; unlogged dates use today's schedule.
        $habits = $user->habits()->where('created_at', '<', $boundaries[1])->get(['id', 'title', 'weekdays', 'created_at', 'archived_at']);
        $completions = DB::table('habit_completions')->whereIn('habit_id', $habits->pluck('id'))->whereBetween('completed_on', $dateRange)
            ->get(['habit_id', 'completed_on', 'completed_count', 'target_count'])->keyBy(fn ($row) => $row->habit_id.':'.$row->completed_on);
        $freezes = DB::table('habit_freezes')->where('user_id', $user->id)->whereBetween('frozen_on', $dateRange)
            ->get(['habit_id', 'frozen_on'])->keyBy(fn ($row) => $row->habit_id.':'.$row->frozen_on);
        $habitStats = [];
        foreach ($habits as $habit) {
            $first = $habit->created_at->copy()->setTimezone($timezone)->toDateString();
            $archived = $habit->archived_at?->copy()->setTimezone($timezone)->toDateString();
            $weekdays = array_map('intval', $habit->weekdays ?? []);
            $stats = ['id' => $habit->id, 'title' => $habit->title, 'due' => 0, 'done' => 0, 'frozen' => 0];
            for ($day = $previousStart; $day->lte($end); $day = $day->addDay()) {
                $date = $day->toDateString();
                if ($date < $first || ($archived && $date >= $archived) || !in_array($day->dayOfWeek, $weekdays, true)) continue;
                $current = $date >= $start->toDateString();
                $key = $habit->id.':'.$date;
                if ($freezes->has($key)) {
                    $daily[$date]['frozen']++;
                    if ($current) $stats['frozen']++;
                    continue;
                }
                $entry = $completions->get($key);
                $done = (int) ($entry && $entry->target_count > 0 && $entry->completed_count >= $entry->target_count);
                $daily[$date]['habit_due']++;
                $daily[$date]['habit_done'] += $done;
                if ($current) {
                    $stats['due']++;
                    $stats['done'] += $done;
                }
            }
            if ($stats['due'] || $stats['frozen']) $habitStats[] = $stats;
        }
        // Only count nonempty pages. No private journal content is retrieved, sent, or analysed.
        $reflectedDates = DB::table('reflection_pages')->where('user_id', $user->id)->whereBetween('written_on', $dateRange)
            ->where(fn ($query) => $query->where('preview', '!=', '')->orWhere('title', '!=', ''))->distinct()->pluck('written_on');
        foreach ($reflectedDates as $date) if (isset($daily[$date])) $daily[$date]['reflected'] = true;
        $current = array_filter($daily, fn ($date) => $date >= $start->toDateString(), ARRAY_FILTER_USE_KEY);
        $previous = array_filter($daily, fn ($date) => $date < $start->toDateString(), ARRAY_FILTER_USE_KEY);
        $sum = fn ($rows, $key) => array_sum(array_column($rows, $key));
        $summary = function ($rows) use ($sum) {
            return [
                'focus_seconds' => $sum($rows, 'focus_seconds'), 'focus_sessions' => $sum($rows, 'focus_sessions'),
                'focus_days' => count(array_filter($rows, fn ($day) => $day['focus_seconds'] > 0)),
                'planned' => $sum($rows, 'planned'), 'completed' => $sum($rows, 'completed'),
                'habit_due' => $sum($rows, 'habit_due'), 'habit_done' => $sum($rows, 'habit_done'), 'frozen' => $sum($rows, 'frozen'),
                'reflection_days' => count(array_filter($rows, fn ($day) => $day['reflected'])),
            ];
        };
        $bands = array_map(fn ($band) => ['seconds' => array_sum(array_column($heatmap, $band)), 'sessions' => $bandSessions[$band], 'days' => count($bandDates[$band])], range(0, 3));
        $goalActions = DB::table('tasks')->join('goals', 'goals.id', '=', 'tasks.goal_id')->where('tasks.user_id', $user->id)->where('goals.user_id', $user->id)
            ->whereNull('tasks.deleted_at')->where('tasks.completed_at', '>=', $start->setTimezone('UTC'))->where('tasks.completed_at', '<', $today->setTimezone('UTC'))
            ->selectRaw('goals.id, goals.title, COUNT(*) as completed')->groupBy('goals.id', 'goals.title')->orderByDesc('completed')->orderBy('goals.id')->limit(8)->get()
            ->map(fn ($goal) => ['id' => $goal->id, 'title' => $goal->title, 'completed' => (int) $goal->completed])->all();
        usort($chunks, fn ($a, $b) => $b['planned'] <=> $a['planned']);
        usort($habitStats, fn ($a, $b) => ($b['done'] / max(1, $b['due'])) <=> ($a['done'] / max(1, $a['due'])) ?: $b['due'] <=> $a['due']);
        return [
            'days' => $days, 'start_date' => $start->toDateString(), 'end_date' => $end->toDateString(), 'timezone' => $timezone,
            'previous_start' => $previousStart->toDateString(), 'previous_end' => $previousEnd->toDateString(),
            'has_full_previous_period' => $joined->lte($previousStart),
            'current' => $summary($current), 'previous' => $summary($previous),
            'daily' => array_map(fn ($date, $row) => ['date' => $date, ...$row], array_keys($current), array_values($current)),
            'heatmap' => $heatmap, 'focus_bands' => $bands, 'priorities' => $priorities,
            'chunks' => array_slice(array_values($chunks), 0, 8), 'habits' => $habitStats, 'goals' => $goalActions,
        ];
    }
}