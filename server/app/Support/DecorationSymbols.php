<?php

namespace App\Support;

use App\Models\Decoration;
use App\Models\Theme;
use App\Models\User;

/** A symbol references its actual catalog item, never client-supplied SVG. */
final class DecorationSymbols
{
    public static function isSymbol(?string $value): bool
    {
        return is_string($value) && preg_match('/^decor:[dt]:[1-9][0-9]{0,15}:[0-2]$/D', $value) === 1;
    }

    public static function allows(User $user, string $symbol): bool
    {
        if (!self::isSymbol($symbol)) return false;
        [, $kind, $id] = explode(':', $symbol);
        $testing = AppearanceTesting::enabled($user);
        if ($kind === 't') {
            $theme = Theme::query()->whereNull('user_id')->whereNotNull('special_key')->whereKey($id)->first();
            if (!$theme) return false;
            return $testing || Theme::query()->selectable($user)->whereKey($id)->exists();
        }
        $decoration = Decoration::query()->whereKey($id)->where(fn($query) => $query->whereNull('user_id')->orWhere('user_id', $user->id))->first();
        if (!$decoration) return false;
        if ($testing) return true;
        $day = ActivityDays::today($user);
        return $decoration->visibleFor($user, $day, Decoration::birthdayToday($user->settings, $day))
            && $decoration->cosmeticAccess($user)['unlocked'];
    }

    public static function themes(User $user): array
    {
        $testing = AppearanceTesting::enabled($user);
        $query = $testing ? Theme::query()->whereNull('user_id') : Theme::query()->availableFor($user);
        $owned = Theme::ownedThemeKeys($user);
        $plans = $user->activePaidPlanIds();
        return $query->whereNotNull('special_key')->orderBy('name')->get(Theme::PUBLIC_FIELDS)
            ->map(fn($theme) => [...$theme->toArray(), ...$theme->cosmeticAccess($user, $owned, $plans),
                ...($testing ? ['unlocked'=>true, 'testing_only'=>true] : [])])->all();
    }
}
