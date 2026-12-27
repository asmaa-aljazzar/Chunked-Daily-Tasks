<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Decoration;
use Illuminate\Http\Request;

class DecorationController extends Controller
{
    private function rules(bool $admin): array
    {
        return [
            'name' => 'required|string|min:2|max:60',
            'motif' => 'required|in:stars,balloons,petals,snow,lanterns,sparkles,leaves,bats',
            'frame' => 'required|in:glow,garland,orbit,confetti',
            'primary_color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'secondary_color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'season' => $admin ? 'nullable|in:winter,spring,summer,autumn,birthday,custom' : 'prohibited',
            'starts_on' => $admin ? 'nullable|required_if:season,custom|date_format:Y-m-d' : 'prohibited',
            'ends_on' => $admin ? 'nullable|required_if:season,custom|date_format:Y-m-d|after_or_equal:starts_on' : 'prohibited',
            'is_active' => $admin ? 'sometimes|boolean' : 'prohibited',
        ];
    }

    public function index(Request $request): array
    {
        $user = $request->user();
        $settings = $user->settings()->firstOrCreate([]);
        $premium = $user->role === 'admin' || $user->hasPremiumSubscription();
        $presets = Decoration::query()->whereNull('user_id')->where('is_active', true)->orderBy('name')->get();
        $custom = $premium ? Decoration::query()->where('user_id', $user->id)->orderByDesc('id')->get() : collect();
        $choice = $settings->decoration_id ? $presets->concat($custom)->firstWhere('id', $settings->decoration_id) : null;
        $today = \App\Support\ActivityDays::today($user);
        $season = match ((int) $today->month) { 12, 1, 2 => 'winter', 3, 4, 5 => 'spring', 6, 7, 8 => 'summer', default => 'autumn' };
        $birthdayMode = (bool) $settings->birthday_mode;
        $automatic = ($birthdayMode ? $presets->firstWhere('season', 'birthday') : null)
            ?? $presets->first(fn ($item) => $item->season === 'custom' && $item->availableOn($today))
            ?? $presets->firstWhere('season', $season);
        $presets->each(fn ($item) => $item->setAttribute('available_now', $item->availableOn($today, $birthdayMode)));

        return [
            'presets' => $presets, 'custom' => $custom, 'premium' => $premium,
            'mode' => $settings->decoration_mode ?? 'auto',
            'motion' => $settings->decoration_motion ?? 'subtle',
            'selected_id' => $choice?->id,
            'active' => ($settings->decoration_mode ?? 'auto') === 'off' ? null
                : (($settings->decoration_mode ?? 'auto') === 'manual' ? ($choice && ($choice->user_id || $choice->availableOn($today, $birthdayMode)) ? $choice : null) : $automatic),
        ];
    }

    public function preference(Request $request): array
    {
        $data = $request->validate([
            'mode' => 'sometimes|in:auto,manual,off',
            'motion' => 'sometimes|in:off,subtle,full',
            'selected_id' => 'sometimes|nullable|integer',
        ]);
        $user = $request->user();
        $settings = $user->settings()->firstOrCreate([]);
        if (array_key_exists('selected_id', $data) && $data['selected_id'] !== null) {
            $decoration = Decoration::findOrFail($data['selected_id']);
            abort_unless(($decoration->user_id === null && $decoration->availableOn(\App\Support\ActivityDays::today($user), (bool) $settings->birthday_mode))
                || ($decoration->user_id === $user->id && ($user->role === 'admin' || $user->hasPremiumSubscription())), 403);
            $settings->decoration_id = $decoration->id;
        } elseif (array_key_exists('selected_id', $data)) $settings->decoration_id = null;
        if (isset($data['mode'])) $settings->decoration_mode = $data['mode'];
        if (isset($data['motion'])) $settings->decoration_motion = $data['motion'];
        $settings->save();
        return $this->index($request);
    }

    public function store(Request $request): array
    {
        $user = $request->user();
        abort_unless($user->role === 'admin' || $user->hasPremiumSubscription(), 403, 'Custom decorations require Premium.');
        abort_if(Decoration::where('user_id', $user->id)->count() >= 12, 422, 'You can save up to 12 decorations.');
        $decoration = Decoration::create([...$request->validate($this->rules(false)), 'user_id' => $user->id]);
        return ['decoration' => $decoration];
    }

    public function update(Request $request, Decoration $decoration): array
    {
        $user = $request->user();
        abort_unless($decoration->user_id === $user->id, 403);
        abort_unless($user->role === 'admin' || $user->hasPremiumSubscription(), 403, 'Custom decorations require Premium.');
        $decoration->update($request->validate($this->rules(false)));
        return ['decoration' => $decoration];
    }

    public function destroy(Request $request, Decoration $decoration): array
    {
        abort_unless($decoration->user_id === $request->user()->id, 403);
        $decoration->delete();
        return ['deleted' => true];
    }

    public function adminIndex(): array
    {
        return ['decorations' => Decoration::whereNull('user_id')->orderByDesc('id')->get()];
    }

    public function adminStore(Request $request): array
    {
        $data = $request->validate($this->rules(true));
        if (($data['season'] ?? null) !== 'custom') { $data['starts_on'] = null; $data['ends_on'] = null; }
        return ['decoration' => Decoration::create([...$data, 'user_id' => null])];
    }

    public function adminUpdate(Request $request, Decoration $decoration): array
    {
        abort_unless($decoration->user_id === null, 404);
        $data = $request->validate($this->rules(true));
        if (($data['season'] ?? null) !== 'custom') { $data['starts_on'] = null; $data['ends_on'] = null; }
        $decoration->update($data);
        return ['decoration' => $decoration];
    }
}
