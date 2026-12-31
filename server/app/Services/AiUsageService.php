<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;

class AiUsageService
{
    public function status(User $user): array
    {
        $timezone = $user->settings?->timezone ?: 'Asia/Amman';
        if (! in_array($timezone, timezone_identifiers_list(), true)) $timezone = 'Asia/Amman';
        $now = now($timezone);
        $date = $now->toDateString();
        if ($user->role === 'admin') {
            return [
                'limit' => null,
                'used' => 0,
                'remaining' => null,
                'unlimited' => true,
                'usage_date' => $date,
                'timezone' => $timezone,
                'resets_at' => $now->copy()->addDay()->startOfDay()->toIso8601String(),
            ];
        }

        $limit = app(PlanEntitlements::class)->forUser($user)['ai']['daily_requests'];
        $used = (int) DB::table('ai_daily_usages')->where('user_id', $user->id)->where('usage_date', $date)->value('requests_count');

        return [
            'limit' => $limit,
            'used' => $used,
            'remaining' => max(0, $limit - $used),
            'unlimited' => false,
            'usage_date' => $date,
            'timezone' => $timezone,
            'resets_at' => $now->copy()->addDay()->startOfDay()->toIso8601String(),
        ];
    }

    // Reserve one request before contacting Gemini. Failed upstream attempts can
    // incur provider cost too, so they count. Validation failures do not count.
    public function consume(User $user): array
    {
        $usage = $this->status($user);
        if ($usage['unlimited']) return $usage;

        DB::table('ai_daily_usages')->insertOrIgnore([
            'user_id' => $user->id, 'usage_date' => $usage['usage_date'],
            'requests_count' => 0, 'created_at' => now(), 'updated_at' => now(),
        ]);

        // Conditional increment is atomic, including simultaneous browser tabs.
        $reserved = DB::table('ai_daily_usages')->where('user_id', $user->id)
            ->where('usage_date', $usage['usage_date'])->where('requests_count', '<', $usage['limit'])
            ->increment('requests_count', 1, ['updated_at' => now()]);

        if (! $reserved) {
            throw new HttpResponseException(response()->json([
                'message' => 'You have reached your daily AI request limit. You can ask again tomorrow.',
                'code' => 'daily_ai_limit_reached',
                'usage' => $this->status($user),
            ], 429));
        }

        return $this->status($user);
    }
}
