<?php

namespace App\Models;

use App\Support\ActivityDays;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class Theme extends Model
{
    public const PUBLIC_FIELDS = ['id','name','light_colors','dark_colors','is_premium','access_tier','plan_id','price_minor','special_key'];

    /**
     * An official theme linked to a seasonal collection inherits its period.
     * Inactive and unscheduled linked collections stay hidden too. Admin
     * catalog/edit routes are deliberately not constrained by this scope.
     */
    public function scopeAvailableFor(Builder $query, User $user, bool $respectOwnership=true): Builder
    {
        $query->whereNull('user_id')->where('is_active',true);
        if ($user->role === 'admin') return $query;

        $day=ActivityDays::today($user);
        $birthday=Decoration::birthdayToday($user->settings,$day);
        $linked=Decoration::query()->whereNull('user_id')->whereNotNull('theme_id')->whereNotNull('season')
            ->get(['theme_id','season','is_active','starts_on','ends_on'])->groupBy('theme_id');
        $unavailable=$linked->filter(fn($collections)=>!$collections->contains(fn($collection)=>$collection->availableOn($day,$birthday)))
            ->keys()->map(fn($id)=>(int)$id)->all();

        if ($respectOwnership) {
            // Seasonal drops disappear for unowned users after the offer ends.
            // Permanent purchases remain visible until an admin disables the theme.
            $unavailable=array_values(array_diff($unavailable,self::ownedThemeIds($user)));
        }
        return $query->whereNotIn('id',$unavailable);
    }

    public static function ownedThemeKeys(User $user): array
    {
        return DB::table('cosmetic_owned_items')->where('user_id',$user->id)->where('item_key','like','theme:%')
            ->pluck('item_key')->all();
    }

    public static function ownedThemeIds(User $user): array
    {
        return collect(self::ownedThemeKeys($user))->filter(fn($key)=>preg_match('/^theme:[1-9][0-9]*$/D',$key))
            ->map(fn($key)=>(int)substr($key,6))->all();
    }

    public function scopeSelectable(Builder $query, User $user): Builder
    {
        $query->availableFor($user);
        if ($user->role === 'admin') return $query;

        $planIds = $user->activePaidPlanIds();
        $ownedIds=self::ownedThemeIds($user);

        return $query->where(function (Builder $access) use ($planIds,$ownedIds) {
            $access->whereIn('access_tier', ['free', 'all'])
                ->orWhere(function (Builder $specificPlan) use ($planIds) {
                    $specificPlan->where('access_tier', 'plan')->whereIn('plan_id', $planIds);
                });

            if ($planIds !== []) {
                $access->orWhere('access_tier', 'premium');
            }
            if ($ownedIds !== []) {
                $access->orWhereIn('id',$ownedIds);
            }
        });
    }

    /** Resolve the saved choice consistently across login, gallery and preference writes. */
    public static function effectiveFor(User $user, ?UserSetting $settings, bool $includeEvent=true): ?self
    {
        if (!$settings) return null;
        $user->setRelation('settings',$settings);
        $eventTheme=$includeEvent ? \App\Support\EventAppearance::selected($user,$settings,'theme')?->theme_id : null;
        foreach (array_unique(array_filter([$eventTheme,$settings->theme_id,$settings->theme_fallback_id])) as $id) {
            $theme=self::query()->selectable($user)->find($id,self::PUBLIC_FIELDS);
            if ($theme) return $theme;
        }
        return null;
    }

    // Called only for active, date-eligible official catalog entries.
    public function cosmeticAccess(User $user, ?array $ownedKeys=null, ?array $planIds=null): array
    {
        $planIds??=$user->activePaidPlanIds();
        $ownedKeys??=self::ownedThemeKeys($user);
        $tier=match($this->access_tier){'individual'=>'individual','premium','plan'=>'premium',default=>'free'};
        // Ownership is permanent even if an administrator later changes the
        // catalog tier or ends a seasonal offer. Admin disabling still applies.
        $owned=in_array('theme:'.$this->id,$ownedKeys,true);
        $unlocked=$owned||$user->role==='admin'||match($this->access_tier){
            'individual'=>$owned,
            'premium'=>$planIds!==[],
            'plan'=>in_array((int)$this->plan_id,array_map('intval',$planIds),true),
            'free','all'=>true,
            default=>false,
        };
        return ['tier'=>$tier,'owned'=>$owned,'unlocked'=>$unlocked,
            'price_minor'=>$tier==='individual'?(int)$this->price_minor:null,
            'currency'=>$tier==='individual'?'USD':null];
    }

    public static function individualItem(string $key,User $user): ?array
    {
        if(!preg_match('/^theme:([1-9][0-9]{0,18})$/D',$key,$match))return null;
        $theme=self::query()->availableFor($user,false)->whereKey($match[1])->where('access_tier','individual')->where('price_minor','>=',50)->first();
        if(!$theme)return null;
        return ['name'=>$theme->name,'stripe_amount'=>(int)$theme->price_minor,'currency'=>'USD','special'=>(bool)$theme->special_key];
    }

    protected $fillable = [
        'name','mode','colors','light_colors','dark_colors','decorations','is_active',
        'is_premium','access_tier','plan_id','price_minor',
    ];

    public function user(): BelongsTo { return $this->belongsTo(User::class); }
    public function plan(): BelongsTo { return $this->belongsTo(Plan::class); }
    public function userSettings(): HasMany { return $this->hasMany(UserSetting::class); }

    protected function casts(): array
    {
        return [
            'colors'=>'array','light_colors'=>'array','dark_colors'=>'array','decorations'=>'array',
            'is_active'=>'boolean','is_premium'=>'boolean','price_minor'=>'integer',
        ];
    }
}
