<?php

namespace App\Support;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class FocusHistory
{
    public static function record(User $user, string $key, int $seconds, int $endedAt): void
    {
        DB::transaction(function () use ($user, $key, $seconds, $endedAt) {
            if (!User::whereKey($user->id)->lockForUpdate()->first(['id'])) return;
            if (DB::table('focus_sessions')->where('session_key', $key)->exists()) return;

            $ended = CarbonImmutable::createFromTimestamp($endedAt, 'UTC');
            $date = $ended->setTimezone(ActivityDays::today($user)->timezone)->toDateString();
            $started = $ended->subSeconds($seconds);
            $plan = DB::table('focus_plans')->insertGetId([
                'user_id' => $user->id, 'planned_date' => $date, 'focus_minutes' => (int) ceil($seconds / 60),
                'completed_sessions' => 1, 'status' => 'completed', 'phase_remaining_seconds' => 0,
                'phase_started_at' => $started, 'phase_ends_at' => $ended, 'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('focus_sessions')->insert([
                'user_id' => $user->id, 'focus_plan_id' => $plan, 'session_key' => $key,
                'planned_date' => $date, 'session_number' => 1, 'status' => 'completed',
                'planned_seconds' => $seconds, 'focused_seconds' => $seconds, 'remaining_seconds' => 0,
                'started_at' => $started, 'ended_at' => $ended, 'counted_at' => now(), 'created_at' => now(), 'updated_at' => now(),
            ]);
        });
    }
}
