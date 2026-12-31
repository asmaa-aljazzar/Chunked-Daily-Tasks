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
            'event_choices' => 'sometimes|array:theme,decoration,pet',
            'event_choices.theme' => 'required_with:event_choices|boolean',
            'event_choices.decoration' => 'required_with:event_choices|boolean',
            'event_choices.pet' => 'required_with:event_choices|boolean',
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
                if($settings->birthday!==$input['birthday']) foreach(['theme','decoration','pet'] as $aspect) \App\Support\EventAppearance::clear($settings,$aspect,true);
                $settings->birthday = $input['birthday'];
                $settings->birthday_onboarding_seen = true;
            }
            if (array_key_exists('mode', $input)) {
                $settings->birthday_mode = $input['mode'] && $this->isBirthday($settings, $today);
                if ($this->isBirthday($settings, $today)) $settings->birthday_greeted_year = $today->year;
                if(!$settings->birthday_mode) foreach(['theme','decoration','pet'] as $aspect) \App\Support\EventAppearance::clear($settings,$aspect,true);
            }
            if (!empty($input['finish_onboarding'])) $settings->birthday_onboarding_seen = true;
            if (!empty($input['dismiss_greeting']) && $this->isBirthday($settings, $today)) {
                $settings->birthday_greeted_year = $today->year;
            }
            if(isset($input['event_choices'])) {
                abort_unless($this->isBirthday($settings,$today),422,'Your birthday celebration is not available today.');
                $choices=$input['event_choices'];
                $collection=\App\Models\Decoration::birthdayCollection(\App\Models\Decoration::whereNull('user_id')->where('is_active',true)->get()->filter(fn($item)=>$item->cosmeticAccess($user)['unlocked']),true);
                abort_if(!$collection&&in_array(true,array_map('boolval',$choices),true),422,'Birthday collection is not available.');
                $settings->birthday_mode=in_array(true,array_map('boolval',$choices),true);
                $settings->birthday_greeted_year=$today->year;
                $user->setRelation('settings',$settings);
                if(!empty($choices['theme'])) abort_unless($collection->theme_id&&\App\Models\Theme::query()->selectable($user)->whereKey($collection->theme_id)->exists(),403,'This theme is not available.');
                if($collection) \App\Support\EventAppearance::remember($settings,$collection,$today,$choices);
            }
            $settings->save();
            return [...$this->state($settings, $today),'appearance'=>['theme'=>\App\Models\Theme::effectiveFor($user,$settings),'mode'=>$settings->theme_mode??'light']];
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
