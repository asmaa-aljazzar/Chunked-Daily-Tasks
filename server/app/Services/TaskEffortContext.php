<?php

namespace App\Services;

use App\Models\User;
use App\Models\DayStructure;
use Carbon\CarbonImmutable;
use App\Models\ReflectionPage;
use App\Support\ActivityDays;

class TaskEffortContext
{
    public static function resolvedChunks(User $user, ?DayStructure $structure, string $date): \Illuminate\Support\Collection
    {
        $resolved = app(LocalRhythmTimes::class)->resolve($structure, $date, $user->settings?->local_time_location);
        return collect($resolved['chunks'] ?? [])->map(fn ($chunk) => (object) $chunk)->sortBy('sort_order')->values();
    }

    public static function timeWindow(User $user, object $chunk, string $date): array
    {
        if (!$chunk->start_time || !$chunk->end_time) return ['scheduled_minutes' => null, 'remaining_if_current_minutes' => null];
        $minute = fn ($time) => (int) substr($time, 0, 2) * 60 + (int) substr($time, 3, 2);
        $start = $minute($chunk->start_time); $end = $minute($chunk->end_time);
        $total = ($end - $start + 1440) % 1440;
        $today = ActivityDays::today($user);
        $now = CarbonImmutable::now($today->timezone);
        $elapsed = ($now->hour * 60 + $now->minute - $start + 1440) % 1440;
        return ['scheduled_minutes' => $total ?: null, 'remaining_if_current_minutes' => $date === $today->toDateString() && $elapsed < $total ? $total - $elapsed : null];
    }

    public static function forUser(User $user): array
    {
        $today = ActivityDays::today($user);
        $since = now()->subDays(60);
        $sessions = $user->focusSessions()->where('status', 'completed')->where('focused_seconds', '>', 0)
            ->whereBetween('started_at', [$since, now()])->latest('started_at')->limit(200)->get(['focused_seconds', 'chunk_id']);
        $estimates = $user->tasks()->whereNotNull('estimated_minutes')->where('updated_at', '>=', $since)
            ->latest('updated_at')->limit(40)->get(['title', 'estimated_minutes', 'completed_at'])->map(fn ($task) => [
                'title' => $task->title, 'planned_estimate_minutes' => $task->estimated_minutes, 'completed' => $task->completed_at !== null,
            ])->all();
        return [
            'recent_planned_estimates_not_actual_durations' => $estimates,
            'sampled_focus_sessions' => $sessions->count(),
            'median_focus_session_minutes' => $sessions->isEmpty() ? null : round($sessions->median('focused_seconds') / 60),
            'focus_sessions_by_chunk' => $sessions->groupBy('chunk_id')->map(fn ($items) => ['count' => $items->count(), 'median_minutes' => round($items->median('focused_seconds') / 60)])->all(),
        ];
    }

    public static function sharedReflections(User $user): array
    {
        if (! $user->hasPremiumFeatureAccess()) return [];
        $today = ActivityDays::today($user);
        return ReflectionPage::readableContext($user, from: $today->subDays(7)->toDateString(), through: $today->toDateString());
    }
}
