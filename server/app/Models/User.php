<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Models\DayStructure;
use Database\Factories\UserFactory;
use Illuminate\Notifications\Notifiable;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;

class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
         'remember_token',
        'avatar_path',
        'pending_focus_invite',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    protected $appends = ['avatar_url'];

    public function getAvatarUrlAttribute(): ?string
    {
        $path = $this->getAttribute('avatar_path');
        return $path ? '/api/users/'.$this->id.'/avatar?v='.substr(hash('sha256', $path), 0, 16) : null;
    }

    public function dayStructures(): HasMany
    {
        return $this->hasMany(DayStructure::class);
    }

    public function activeDayStructure(): BelongsTo
    {
        return $this->belongsTo(DayStructure::class, 'active_day_structure_id');
    }

    public function settings(): HasOne
    {
        return $this->hasOne(UserSetting::class);
    }

    public function goals(): HasMany
    {
        return $this->hasMany(Goal::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function habits(): HasMany
    {
        return $this->hasMany(Habit::class);
    }

    public function focusPlans(): HasMany
    {
        return $this->hasMany(FocusPlan::class);
    }

    public function focusSessions(): HasMany
    {
        return $this->hasMany(FocusSession::class);
    }

    public function focusMediaAssets(): HasMany
    {
        return $this->hasMany(FocusMediaAsset::class);
    }

    public function reflections(): HasMany
    {
        return $this->hasMany(Reflection::class);
    }

    public function themes(): HasMany
    {
        return $this->hasMany(Theme::class);
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function hasPremiumSubscription(): bool
    {
        return $this->activePaidSubscriptions()->exists();
    }

    // Feature access only. Purchase and subscription checks must continue
    // using hasPremiumSubscription() and activePaidPlanIds().
    public function hasPremiumFeatureAccess(): bool
    {
        return $this->hasBetaTestAccess() || $this->hasPremiumSubscription();
    }

    public function hasBetaTestAccess(): bool
    {
        return \App\Support\AppearanceTesting::enabled($this);
    }

    public function activePaidPlanIds(): array
    {
        return $this->activePaidSubscriptions()->pluck('plan_id')->all();
    }

    private function activePaidSubscriptions(): HasMany
    {
        return $this->subscriptions()
            ->where('status', 'active')
            ->where(function ($query) {
                $query->whereNull('starts_at')->orWhere('starts_at', '<=', now());
            })
            ->where(function ($query) {
                $query->whereNull('ends_at')->orWhere('ends_at', '>=', now());
            })
            ->whereHas('plan', fn ($query) => $query->where('is_active', true)->where('price', '>', 0));
    }
}
