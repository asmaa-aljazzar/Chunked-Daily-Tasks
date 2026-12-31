<?php

namespace App\Support;

use App\Models\Plan;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class HabitFreezeQuota
{
    public function __construct(private User $user, private CarbonImmutable $today) {}

    public function uses(): Builder
    {
        return DB::table('habit_freeze_uses')->where('user_id', $this->user->id)
            ->where('used_on', '>=', $this->today->startOfMonth()->toDateString())
            ->where('used_on', '<', $this->refillsOn());
    }

    public function refillsOn(): string
    {
        return $this->today->startOfMonth()->addMonth()->toDateString();
    }

    public function allowance(): int
    {
        $month = $this->today->startOfMonth();
        $paid = Plan::query()->whereIn('id', $this->user->activePaidPlanIds())->get();
        $base = $paid->isEmpty()
            ? (int) (Plan::query()->where('is_active', true)->where('price', 0)->max('monthly_freezes') ?? 2)
            : $paid->max(fn (Plan $plan) => $plan->monthly_freezes ?? Plan::defaultMonthlyFreezes($plan->name, (float) $plan->price));

        // A plan that ended during this month still applies during this refill period.
        $endedPlanAllowance = $this->user->subscriptions()->join('plans', 'plans.id', '=', 'subscriptions.plan_id')
            ->whereIn('subscriptions.status', ['active', 'expired', 'canceled', 'past_due'])
            ->where('plans.price', '>', 0)
            ->whereNotNull('subscriptions.starts_at')->where('subscriptions.starts_at', '<=', now())
            ->where(function ($query) use ($month) {
                $query->where(fn ($query) => $query->where('subscriptions.ends_at', '>', $month->utc())
                    ->where('subscriptions.ends_at', '<=', now()))
                    ->orWhere(fn ($query) => $query->where('subscriptions.status', 'canceled')
                        ->where('subscriptions.canceled_at', '>', $month->utc())->where('subscriptions.canceled_at', '<=', now()));
            })->max('plans.monthly_freezes');
        $allowance = max($base, (int) $endedPlanAllowance);

        $key = ['user_id' => $this->user->id, 'month_start' => $month->toDateString()];
        DB::table('habit_freeze_allowances')->insertOrIgnore([...$key, 'allowance' => $allowance]);
        $saved = DB::table('habit_freeze_allowances')->where($key);
        (clone $saved)->where('allowance', '<', $allowance)->update(['allowance' => $allowance]);

        $ordinary = (int) $saved->value('allowance');
        return $this->user->hasBetaTestAccess()
            ? max($ordinary, 4) : $ordinary;
    }
}
