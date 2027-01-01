<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Theme;
use Illuminate\Http\Request;

class UserSettingController extends Controller
{
    public function themes(Request $request)
    {
        $user = $request->user();
        $settings = $user->settings()->firstOrCreate([]);
        $user->setRelation('settings',$settings);
        $owned=Theme::ownedThemeKeys($user);
        $plans=$user->activePaidPlanIds();
        $catalog=Theme::query()->availableFor($user)->orderBy('name')->get(Theme::PUBLIC_FIELDS)
            ->map(fn(Theme $theme)=>array_merge($theme->toArray(),$theme->cosmeticAccess($user,$owned,$plans)));
        // Keep the established unlocked catalog for callers that choose a
        // theme directly. The gallery may additionally preview locked items.
        $themes=$catalog->filter(fn($theme)=>$theme['unlocked'])->values();

        $selectedThemeId = Theme::effectiveFor($user,$settings)?->id;

        return response()->json([
            'themes' => $themes,
            'theme_catalog' => $catalog->values(),
            'theme_checkout_ready' => app(\App\Services\StripeGateway::class)->ready(),
            'theme_checkout_test' => str_starts_with((string)config('services.stripe.secret'),'sk_test_'),
            'theme_id' => $selectedThemeId,
            'theme_mode' => $settings->theme_mode ?? 'light',
            'daytime_mode' => $settings->daytime_mode ?? 'auto',
        ])->header('Cache-Control', 'private, no-store');
    }

    public function updateTheme(Request $request)
    {
        $data = $request->validate([
            'theme_id' => ['sometimes', 'nullable', 'integer', 'exists:themes,id'],
            'theme_mode' => ['sometimes', 'required', 'in:light,dark'],
            'collection_decoration' => ['sometimes','boolean'],
            'daytime_mode' => ['sometimes', 'required', 'in:auto,light,dark'],
        ]);

        $user = $request->user();
        $settings = $user->settings()->firstOrCreate([]);

        $user->setRelation('settings',$settings);
        if (array_key_exists('theme_id', $data) && $data['theme_id'] !== null) {
            $theme = Theme::query()
                ->availableFor($user)->whereKey($data['theme_id'])->first();

            abort_unless($theme, 422, 'This theme is not available.');
            abort_unless(
                Theme::query()->selectable($user)->whereKey($theme->id)->exists(),
                403,
                'Unlock this theme through Premium or an individual purchase before selecting it.'
            );

            // Keep the prior effective choice when a temporary appearance replaces it.
            // Never use an inaccessible or expired theme as a fallback.
            if ((int)$settings->theme_id !== (int)$theme->id) {
                $previous=Theme::effectiveFor($user,$settings,false);
                $settings->theme_fallback_id=$previous?->id;
            }
            $settings->theme_id = $theme->id;
            if ($theme->special_key && ($data['collection_decoration'] ?? true)) {
                $settings->special_decoration_enabled = true;
                $settings->special_decoration_theme_id = $theme->id;
                \App\Support\EventAppearance::clear($settings,'decoration');
                $settings->birthday_mode=false;
            } elseif ($theme->special_key && array_key_exists('collection_decoration',$data) && (!$settings->special_decoration_theme_id || (int)$settings->special_decoration_theme_id===(int)$theme->id)) {
                $settings->special_decoration_enabled = false;
            }
        } elseif (array_key_exists('theme_id', $data)) {
            $settings->theme_id = null;
            $settings->theme_fallback_id = null;
        }

        if (array_key_exists('theme_id', $data)) \App\Support\EventAppearance::clear($settings,'theme');
        if (array_key_exists('theme_mode', $data)) {
            $settings->theme_mode = $data['theme_mode'];
        }

        if (array_key_exists('daytime_mode', $data)) $settings->daytime_mode = $data['daytime_mode'];
        $settings->save();

        return $this->themes($request);
    }

    public function updateChunkCountdown(Request $request)
    {
        $data = $request->validate(['show_chunk_remaining_time' => ['required', 'boolean']]);
        $settings = $request->user()->settings()->firstOrCreate([]);
        $settings->show_chunk_remaining_time = $data['show_chunk_remaining_time'];
        $settings->save();
        return response()->json(['show_chunk_remaining_time' => $settings->show_chunk_remaining_time]);
    }

    public function updateNavigation(Request $request)
    {
        $data = $request->validate([
            'navigation_position' => ['required', 'in:sidebar,top,right,bottom'],
        ]);

        $settings = $request->user()->settings()->firstOrCreate([]);
        $settings->navigation_position = $data['navigation_position'];
        $settings->save();

        return response()->json(['navigation_position' => $settings->navigation_position])
            ->header('Cache-Control', 'private, no-store');
    }
}
