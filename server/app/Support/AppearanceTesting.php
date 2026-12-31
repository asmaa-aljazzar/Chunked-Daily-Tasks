<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

final class AppearanceTesting
{
    // Existing local preview access; staging needs both a separate explicit
    // flag and an account allowlist. Production always fails closed.
    public static function available(User $user): bool
    {
        if ($user->role !== 'user' || !$user->hasVerifiedEmail()) return false;
        if (app()->environment('local')) {
            return (bool)config('app.debug') && (bool)config('app.appearance_testing', false);
        }
        if (!app()->environment('staging') || !config('app.beta_testing', false)) return false;

        $ids = array_filter(array_map('trim', explode(',', (string)config('app.beta_testing_user_ids', ''))));
        return in_array((string)$user->id, $ids, true) || BetaAdmission::admitted($user);
    }

    private static function key(User $user, Request $request): ?string
    {
        if (!self::available($user) || !$request->hasSession()
            || (string)$request->user()?->id !== (string)$user->id) return null;
        return 'beta-test-access:'.$user->id.':'.hash('sha256', $request->session()->getId());
    }

    public static function enabled(User $user): bool
    {
        $key = self::key($user, request());
        return $key !== null && Cache::get($key, false) === true;
    }

    public static function set(User $user, Request $request, bool $enabled): bool
    {
        $key = self::key($user, $request);
        abort_unless($key !== null, 403, 'Beta testing requires an eligible signed-in browser session.');
        if ($enabled) {
            Cache::put($key, true, now()->addMinutes(max(1, (int)config('session.lifetime', 120))));
        } else {
            Cache::forget($key);
        }
        return self::enabled($user);
    }
}
