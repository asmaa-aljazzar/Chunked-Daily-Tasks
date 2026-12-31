<?php

namespace App\Support;

use App\Models\Decoration;
use App\Models\User;
use App\Models\UserSetting;
use Carbon\CarbonImmutable;

final class EventAppearance
{
    public static function birthdayDate(?UserSetting $settings, CarbonImmutable $day): bool
    {
        return $settings?->birthday === $day->format('m-d') ||
            ($settings?->birthday === '02-29' && !$day->isLeapYear() && $day->format('m-d') === '02-28');
    }

    public static function offers(User $user, UserSetting $settings, CarbonImmutable $day, $presets=null, bool $includeHandled=false): \Illuminate\Support\Collection
    {
        $birthday=self::birthdayDate($settings,$day) && ($includeHandled || (int)$settings->birthday_greeted_year!==$day->year);
        $responses=$settings->decoration_event_responses??[];
        $presets??=Decoration::whereNull('user_id')->where('is_active',true)->get();
        return $presets->filter(fn($item)=>$item->season && $item->availableOn($day,$birthday)
            && $item->cosmeticAccess($user)['unlocked'] && ($includeHandled||!in_array($item->eventKey($day),$responses,true)))
            ->sortBy(fn($item)=>match($item->season){'birthday'=>0,'newyear'=>1,'custom'=>2,default=>3})->values();
    }

    public static function offerTheme(User $user, UserSetting $settings, Decoration $collection, CarbonImmutable $day, bool $previewOnly=false): ?\App\Models\Theme
    {
        if(!$collection->theme_id) return null;
        $preview=clone $settings;
        if($collection->season==='birthday') {
            $preview->birthday_mode=true;
            $preview->birthday_greeted_year=$day->year;
        }
        $user->setRelation('settings',$preview);
        try {
            $query=\App\Models\Theme::query();
            $theme=($previewOnly?$query->availableFor($user):$query->selectable($user))->find($collection->theme_id,['id','name','light_colors','dark_colors','access_tier']);
            return $previewOnly && $theme && !in_array($theme->access_tier,['premium','plan'],true) ? null : $theme;
        }
        finally { $user->setRelation('settings',$settings); }
    }

    public static function remember(UserSetting $settings, Decoration $collection, CarbonImmutable $day, array $choices): void
    {
        $events=$settings->event_appearance_choices ?? [];
        $key=$collection->eventKey($day);
        unset($events[$key]);
        $events[$key]=['decoration_id'=>$collection->id,'theme'=>(bool)($choices['theme']??false),
            'decoration'=>(bool)($choices['decoration']??false),'pet'=>(bool)($choices['pet']??false)];
        $settings->event_appearance_choices=array_slice($events,-30,null,true);
    }

    public static function clear(UserSetting $settings, string $aspect, bool $birthdayOnly=false): void
    {
        $events=$settings->event_appearance_choices ?? [];
        foreach($events as $key=>&$event) {
            if(!$birthdayOnly || str_contains($key,':birthday:')) $event[$aspect]=false;
        }
        unset($event);
        $settings->event_appearance_choices=$events;
    }

    // Each aspect resolves independently; declining one event never erases earlier choices.
    public static function selected(User $user, ?UserSetting $settings, string $aspect, ?CarbonImmutable $day=null): ?Decoration
    {
        $events=$settings?->event_appearance_choices ?? [];
        if(!$events) return null;
        $day ??= ActivityDays::today($user);
        $birthday=Decoration::birthdayToday($settings,$day);
        foreach(array_reverse($events,true) as $key=>$choice) {
            if(empty($choice[$aspect])) continue;
            $collection=Decoration::whereNull('user_id')->find($choice['decoration_id']??null);
            if($collection && $collection->eventKey($day)===$key && $collection->availableOn($day,$birthday)
                && $collection->cosmeticAccess($user)['unlocked']) return $collection;
        }
        return null;
    }
}
