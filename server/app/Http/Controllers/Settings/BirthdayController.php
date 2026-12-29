<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\UserSetting;
use App\Support\ActivityDays;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BirthdayController extends Controller
{
    public function show(Request $request): array
    {
        $user = $request->user();
        return $this->state($user->settings()->first(), ActivityDays::today($user));
    }

    public function update(Request $request): array
    {
        $input = $request->validate([
            'birthday' => ['sometimes', 'nullable', 'regex:/^\d{2}-\d{2}$/'],
            'mode' => 'sometimes|required|boolean',
            'finish_onboarding' => 'sometimes|required|boolean',
            'dismiss_greeting' => 'sometimes|required|boolean',
        ]);
        if (isset($input['birthday'])) {
            [$month, $day] = array_map('intval', explode('-', $input['birthday']));
            if (!checkdate($month, $day, 2000)) {
                throw ValidationException::withMessages(['birthday' => 'Choose a valid month and day.']);
            }
        }

        $user = $request->user();
        $today = ActivityDays::today($user);
        return DB::transaction(function () use ($user, $today, $input) {
            $settings = $user->settings()->firstOrCreate([]);
            $settings = $user->settings()->lockForUpdate()->findOrFail($settings->id);
            if (array_key_exists('birthday', $input)) {
                if ($settings->birthday !== $input['birthday']) {
                    $settings->birthday_mode = false;
                    $settings->birthday_greeted_year = null;
                }
                $settings->birthday = $input['birthday'];
                $settings->birthday_onboarding_seen = true;
            }
            if (array_key_exists('mode', $input)) {
                $settings->birthday_mode = $input['mode'] && $this->isBirthday($settings, $today);
                if ($this->isBirthday($settings, $today)) $settings->birthday_greeted_year = $today->year;
            }
            if (!empty($input['finish_onboarding'])) $settings->birthday_onboarding_seen = true;
            if (!empty($input['dismiss_greeting']) && $this->isBirthday($settings, $today)) {
                $settings->birthday_greeted_year = $today->year;
            }
            $settings->save();
            return $this->state($settings, $today);
        });
    }

    private function isBirthday(?UserSetting $settings, CarbonImmutable $today): bool
    {
        return $settings?->birthday === $today->format('m-d')
            || ($settings?->birthday === '02-29' && !$today->isLeapYear() && $today->format('m-d') === '02-28');
    }

    private function state(?UserSetting $settings, CarbonImmutable $today): array
    {
        return [
            'birthday' => $settings?->birthday,
            'is_birthday' => $this->isBirthday($settings, $today),
            'mode' => \App\Models\Decoration::birthdayToday($settings, $today),
            'needs_onboarding' => !$settings?->birthday_onboarding_seen && !$settings?->birthday,
            'show_greeting' => $this->isBirthday($settings, $today) && (int) $settings?->birthday_greeted_year !== $today->year,
        ];
    }
}
