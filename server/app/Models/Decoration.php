<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Decoration extends Model
{
    public const MOTIFS = ['stars','balloons','petals','snow','lanterns','sparkles','leaves','bats','fireworks','fire','water','summer','eid','gothic','vampire','pixel-night'];
    public const FRAMES = ['glow','garland','orbit','confetti'];
    public const LANDING_SEASONS = ['winter','spring','summer','autumn','newyear','custom'];

    protected $fillable = ['user_id', 'theme_id', 'name', 'motif', 'frame', 'primary_color', 'secondary_color', 'season', 'starts_on', 'ends_on', 'is_active','access_tier','price_minor','show_on_landing'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean','price_minor'=>'integer','show_on_landing'=>'boolean'];
    }

    public static function canCustomize(User $user): bool
    {
        return $user->role === 'admin' || app(\App\Services\PlanEntitlements::class)->forUser($user)['decorations']['custom'];
    }

    public static function canAnimateFrame(User $user): bool
    {
        return $user->role === 'admin' || app(\App\Services\PlanEntitlements::class)->forUser($user)['decorations']['animated_frame'];
    }

    public static function ownedKeys(User $user): array
    {
        return \Illuminate\Support\Facades\DB::table('cosmetic_owned_items')->where('user_id',$user->id)->where('item_key','like','decoration:%')->pluck('item_key')->all();
    }

    public function cosmeticAccess(User $user, ?array $ownedKeys=null, ?bool $premium=null): array
    {
        $tier=$this->user_id!==null?'premium':($this->access_tier??'free');
        $owned=$this->user_id===null && in_array('decoration:'.$this->id,$ownedKeys??self::ownedKeys($user),true);
        $premium=$premium??($user->role==='admin'||$user->hasPremiumFeatureAccess());
        $unlocked=$this->user_id!==null?((int)$this->user_id===(int)$user->id && self::canCustomize($user)):($owned||$tier==='free'||($tier==='premium'&&$premium));
        $price=$tier==='individual'?(int)$this->price_minor:null;
        return ['access_tier'=>$tier,'owned'=>$owned,'unlocked'=>$unlocked,'price_minor'=>$price,'currency'=>$price?'USD':null,'jod_reference_minor'=>$price?(int)round($price*7.09):null];
    }

    public function visibleFor(User $user, \Carbon\CarbonImmutable $day, bool $birthday, ?array $ownedKeys=null): bool
    {
        if (!$this->is_active) return false;
        return $this->availableOn($day,$birthday) || ($this->user_id===null && in_array('decoration:'.$this->id,$ownedKeys??self::ownedKeys($user),true));
    }

    public static function individualItem(string $key, User $user): ?array
    {
        if (!preg_match('/^decoration:(\\d+)$/D',$key,$match)) return null;
        $item=self::whereNull('user_id')->where('is_active',true)->where('access_tier','individual')->whereKey((int)$match[1])->first();
        if(!$item||$item->price_minor<50||!$item->availableOn(\App\Support\ActivityDays::today($user),self::birthdayToday($user->settings()->first(),\App\Support\ActivityDays::today($user))))return null;
        return ['name'=>$item->name,'stripe_amount'=>(int)$item->price_minor,'currency'=>'USD'];
    }

    public static function birthdayToday(?UserSetting $settings, \Carbon\CarbonImmutable $day): bool
    {
        return (bool) $settings?->birthday_mode && (int) $settings?->birthday_greeted_year === $day->year && ($settings->birthday === $day->format('m-d')
            || ($settings->birthday === '02-29' && !$day->isLeapYear() && $day->format('m-d') === '02-28'));
    }

    public static function birthdayCollection(\Illuminate\Support\Collection $presets, bool $birthday): ?self
    {
        if (!$birthday) return null;
        $available = $presets->filter(fn ($item) => $item->user_id === null && $item->is_active)->sortBy('name');
        return $available->firstWhere('season', 'birthday');
    }

    public static function automaticFor(\Illuminate\Support\Collection $presets, \Carbon\CarbonImmutable $day, bool $birthday): ?self
    {
        $season = match ((int) $day->month) { 12, 1, 2 => 'winter', 3, 4, 5 => 'spring', 6, 7, 8 => 'summer', default => 'autumn' };
        $available = $presets->filter(fn ($item) => $item->user_id === null && $item->availableOn($day, $birthday))->sortBy('name');
        return self::birthdayCollection($presets, $birthday)
            ?? $available->firstWhere('season', 'newyear')
            ?? $available->firstWhere('season', 'custom')
            ?? $available->firstWhere('season', $season);
    }

    public function eventKey(\Carbon\CarbonImmutable $day): ?string
    {
        $year=(int)$day->year;
        $period=match($this->season) {
            'newyear' => (string)($day->month===12 ? $year+1 : $year),
            'winter' => (string)($day->month===12 ? $year+1 : $year),
            'spring','summer','autumn','birthday' => (string)$year,
            'custom' => $this->starts_on && $this->ends_on ? $this->starts_on.':'.$this->ends_on : null,
            default => null,
        };
        return $period ? $this->id.':'.$this->season.':'.$period : null;
    }
    public function availableOn(\Carbon\CarbonImmutable $day, bool $birthdayMode = false): bool
    {
        if (!$this->is_active) return false;
        $date = $day->toDateString();
        return match ($this->season) {
            'winter' => in_array((int) $day->month, [12, 1, 2], true),
            'spring' => in_array((int) $day->month, [3, 4, 5], true),
            'summer' => in_array((int) $day->month, [6, 7, 8], true),
            'autumn' => in_array((int) $day->month, [9, 10, 11], true),
            'birthday' => $birthdayMode,
            'newyear' => in_array($day->format('m-d'), ['12-31', '01-01', '01-02'], true),
            'custom' => $this->starts_on && $this->ends_on && $this->starts_on <= $date && $this->ends_on >= $date,
            default => true,
        };
    }
}
