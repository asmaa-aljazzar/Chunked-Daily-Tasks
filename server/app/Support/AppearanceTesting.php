<?php

namespace App\Support;

use App\Models\User;

final class AppearanceTesting
{
    // The feature is disabled by default and cannot be enabled in production,
    // even if the local flag accidentally appears in a deployed environment.
    public static function available(User $user): bool
    {
        return app()->environment('local') && (bool)config('app.debug')
            && (bool)config('app.appearance_testing',false)
            && $user->role==='user' && $user->hasVerifiedEmail();
    }
}
