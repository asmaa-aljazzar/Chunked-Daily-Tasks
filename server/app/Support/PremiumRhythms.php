<?php

namespace App\Support;

use App\Models\User;

final class PremiumRhythms
{
    public static function authorize(User $user): void
    {
        abort_unless($user->hasPremiumFeatureAccess(), 403, 'Custom rhythms require Premium.');
    }
}
