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

    // Store the explicitly selected preview preference per account, but always
    // re-check environment, eligibility and authenticated session first.
    public static function enabled(User $user): bool
    {
        $request = request();
        $legacyKey = self::key($user, $request);
        if ($legacyKey === null) return false;
        $memo = 'appearance-testing-preference:'.$user->id;
        if ($request->attributes->has($memo)) return $request->attributes->get($memo) === true;
        $enabled = $user->settings()->value('beta_testing_enabled');
        // Carry an already-authorized legacy session's ON choice forward once.
        // An explicit OFF (false) never falls back to an old cached session.
        if ($enabled === null && Cache::get($legacyKey, false) === true) {
            $user->settings()->firstOrCreate([]);
            $user->settings()->whereNull('beta_testing_enabled')->update(['beta_testing_enabled' => true]);
            $enabled = $user->settings()->value('beta_testing_enabled');
            Cache::forget($legacyKey);
        }
        $result = (bool) $enabled;
        $request->attributes->set($memo, $result);
        return $result;
    }

    public static function set(User $user, Request $request, bool $enabled): bool
    {
        $legacyKey = self::key($user, $request);
        abort_unless($legacyKey !== null, 403, 'Beta testing requires an eligible signed-in browser session.');
        $settings = $user->settings()->firstOrCreate([]);
        $settings->beta_testing_enabled = $enabled;
        $settings->save();
        Cache::forget($legacyKey);
        $request->attributes->set('appearance-testing-preference:'.$user->id, $enabled);
        return $enabled;
    }
}
