<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Plan extends Model
{
    protected $fillable = ['name', 'price', 'currency', 'billing_interval', 'is_active', 'monthly_freezes', 'features', 'stripe_price_id'];

    protected function casts(): array
    {
        return ['monthly_freezes' => 'integer', 'features' => 'array'];
    }

    public static function defaultMonthlyFreezes(string $name, float $price): int
    {
        return $price === 0.0 ? 2 : (preg_match('/\bpro\b/i', $name) ? 7 : 4);
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }
}
