<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Theme;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SessionUserController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $isPremium = $user->hasPremiumSubscription();
        $payload = [...$user->toArray(), 'is_premium' => $isPremium];

        if ($user->role === 'user' && $user->hasVerifiedEmail()) {
            $settings = $user->settings()->first();
            $payload['navigation_position'] = $settings?->navigation_position ?? 'sidebar';
            $payload['language'] = $settings?->language ?? 'en';
            $payload['timezone'] = $settings?->timezone ?? 'Asia/Amman';
            $payload['onboarding'] = ['completed' => $settings?->onboarded_at !== null, 'skipped' => $settings?->onboarding_skipped_at !== null];
            $theme = $settings?->theme_id === null ? null : Theme::query()->selectable($user)
                ->find($settings->theme_id, ['id', 'name', 'light_colors', 'dark_colors', 'is_premium', 'access_tier', 'plan_id']);
            $payload['appearance'] = ['theme' => $theme, 'mode' => $settings?->theme_mode ?? 'light'];
        }

        return response()->json($payload);
    }
}
