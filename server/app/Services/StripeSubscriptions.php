<?php

namespace App\Services;

use App\Models\Plan;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class StripeSubscriptions
{
    public function sync(array $remote): void
    {
        $userId = $remote['metadata']['user_id'] ?? null;
        $planId = $remote['metadata']['plan_id'] ?? null;
        $plan = $planId ? Plan::find($planId) : null;
        if (!$plan || !$userId || !User::whereKey($userId)->exists()) return;
        $known = DB::table('subscriptions')->where('provider_subscription_id', $remote['id'])->first();
        abort_if($known && (int) $known->user_id !== (int) $userId, 409, 'A subscription cannot change account ownership.');
        $item = $remote['items']['data'][0] ?? [];
        if (($item['price']['id'] ?? null) !== $plan->stripe_price_id || !$plan->is_active || $plan->price <= 0) {
            if ($known) DB::table('subscriptions')->where('id', $known->id)->update(['status' => 'expired', 'ends_at' => now(), 'updated_at' => now()]);
            return;
        }
        $status = match ($remote['status'] ?? '') { 'active' => 'active', 'past_due', 'unpaid' => 'past_due', 'canceled' => 'canceled', 'incomplete_expired' => 'expired', default => 'pending' };
        $end = $remote['current_period_end'] ?? $item['current_period_end'] ?? null;
        if ($status === 'active' && ($remote['latest_invoice']['status'] ?? '') !== 'paid') $status = 'pending';
        if ($status === 'active' && (!$end || $end <= now()->timestamp)) $status = 'expired';
        DB::table('subscriptions')->updateOrInsert(['provider_subscription_id' => $remote['id']], [
            'user_id' => (int) $userId, 'plan_id' => $plan->id, 'provider' => 'stripe', 'stripe_customer_id' => is_string($remote['customer'] ?? null) ? $remote['customer'] : null,
            'status' => $status, 'starts_at' => CarbonImmutable::createFromTimestamp($remote['start_date'] ?? now()->timestamp),
            'ends_at' => $end ? CarbonImmutable::createFromTimestamp($end) : now(), 'canceled_at' => empty($remote['canceled_at']) ? null : CarbonImmutable::createFromTimestamp($remote['canceled_at']),
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }
}
