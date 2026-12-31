<?php

namespace Tests\Support;

use App\Models\Plan;
use App\Models\User;
use Illuminate\Support\Facades\DB;

trait CreatesStudyHost
{
    protected function paidHost(?array $features = null): User
    {
        $user = User::factory()->create(['role' => 'user']);
        $plan = Plan::create([
            'name' => 'Study test plan', 'price' => 1, 'currency' => 'JOD', 'billing_interval' => 'month',
            'is_active' => true, 'features' => $features,
        ]);
        DB::table('subscriptions')->insert([
            'user_id' => $user->id, 'plan_id' => $plan->id, 'status' => 'active',
            'starts_at' => now()->subDay(), 'ends_at' => now()->addMonth(), 'created_at' => now(), 'updated_at' => now(),
        ]);
        return $user;
    }
}
