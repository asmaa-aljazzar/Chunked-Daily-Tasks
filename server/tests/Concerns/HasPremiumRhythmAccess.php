<?php

namespace Tests\Concerns;

use App\Models\Plan;
use App\Models\User;
use Illuminate\Support\Facades\DB;

trait HasPremiumRhythmAccess
{
    private function withPremiumRhythms(User $user): User
    {
        $plan = Plan::query()->create([
            'name' => 'Rhythm Premium', 'price' => 9.99, 'currency' => 'USD', 'billing_interval' => 'month', 'is_active' => true,
        ]);
        DB::table('subscriptions')->insert(['user_id' => $user->id, 'plan_id' => $plan->id, 'status' => 'active', 'starts_at' => now()->subDay(), 'ends_at' => now()->addMonth(), 'created_at' => now(), 'updated_at' => now()]);
        return $user;
    }
}
