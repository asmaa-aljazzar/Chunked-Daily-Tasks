<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Decoration;
use App\Models\Theme;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LandingDecorationController extends Controller
{
    public function show(): JsonResponse
    {
        // The public illustration follows the site's Jordan calendar, independent of users' settings.
        $day = CarbonImmutable::now('Asia/Amman')->startOfDay();
        $collections = Decoration::query()
            ->whereNull('user_id')
            ->where('is_active', true)
            ->where('show_on_landing', true)
            ->whereIn('season', Decoration::LANDING_SEASONS)
            ->get();

        // New Year and scheduled events take precedence over the ordinary season.
        $selected = Decoration::automaticFor($collections, $day, false);
        $effect = $selected && in_array($selected->motif, Decoration::MOTIFS, true) ? [
            'motif' => $selected->motif,
            'primary_color' => preg_match('/^#[0-9a-f]{6}$/iD', $selected->primary_color) ? $selected->primary_color : '#d5b37b',
            'secondary_color' => preg_match('/^#[0-9a-f]{6}$/iD', $selected->secondary_color) ? $selected->secondary_color : '#f8e8c4',
        ] : null;

        $palette = null;
        if ($effect && $selected->theme_id) {
            $theme = Theme::query()->whereNull('user_id')->where('is_active', true)
                ->find($selected->theme_id, ['light_colors','dark_colors']);
            if ($theme) {
                $light = self::safePalette($theme->light_colors);
                $dark = self::safePalette($theme->dark_colors);
                if ($light || $dark) $palette = ['light' => $light, 'dark' => $dark];
            }
        }

        // Only the selected collection's safe colors, never catalog IDs or account data.
        return response()->json(['decoration' => $effect, 'palette' => $palette])->header('Cache-Control', 'public, max-age=60');
    }

    private static function safePalette(?array $colors): ?array
    {
        $palette = [];
        foreach (['primary','background','surface','text','accent'] as $key) {
            $color = $colors[$key] ?? null;
            if (!is_string($color) || !preg_match('/^#[0-9a-f]{6}$/iD', $color)) return null;
            $palette[$key] = $color;
        }
        return $palette;
    }

    public function update(Request $request, Decoration $decoration): JsonResponse
    {
        abort_unless($decoration->user_id === null, 404);
        $data = $request->validate(['show_on_landing' => 'required|boolean']);
        abort_if($data['show_on_landing'] && !in_array($decoration->season, Decoration::LANDING_SEASONS, true),
            422, 'Only seasonal or scheduled event collections can appear on the landing page.');
        $decoration->update(['show_on_landing' => $data['show_on_landing']]);
        return response()->json(['id' => $decoration->id, 'show_on_landing' => $decoration->show_on_landing]);
    }
}
