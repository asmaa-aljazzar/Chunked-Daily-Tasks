<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\UserSetting;
use App\Services\LocalRhythmTimes;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LocalTimePreferenceController extends Controller
{
    public function show(Request $request): array
    {
        return $this->state($request->user()->settings()->first());
    }

    public function update(Request $request): array
    {
        $data = $request->validate([
            ...LocalRhythmTimes::rules(),
            'local_times' => 'sometimes|required|array:city,country,method',
            'finish_onboarding' => 'required_without:local_times|boolean',
        ]);
        return DB::transaction(function () use ($request, $data) {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            $settings = $user->settings()->firstOrCreate([]);
            if (isset($data['local_times'])) $settings->local_time_location = $data['local_times'];
            if (isset($data['local_times']) || !empty($data['finish_onboarding'])) $settings->local_times_onboarding_seen = true;
            $settings->save();
            return $this->state($settings);
        });
    }

    private function state(?UserSetting $settings): array
    {
        return ['location' => $settings?->local_time_location, 'needs_onboarding' => !$settings?->local_times_onboarding_seen && !$settings?->local_time_location];
    }
}
