<?php

namespace App\Console\Commands;

use App\Models\Plan;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class EnableLocalStudyHost extends Command
{
    protected $signature = 'study:enable-local-host {email : An existing verified local account}';
    protected $description = 'Enable study-room hosting for one day in local development, without making a payment';

    public function handle(): int
    {
        if (!app()->environment(['local', 'testing'])) {
            $this->error('This helper is restricted to local development and automated tests.');
            return self::FAILURE;
        }
        $user = User::where('email', $this->argument('email'))->where('role', 'user')->whereNotNull('email_verified_at')->first();
        if (!$user) {
            $this->error('Choose an existing verified user account in your local database.');
            return self::FAILURE;
        }
        DB::transaction(function () use ($user) {
            $plan = Plan::firstOrCreate(['name' => '[LOCAL TEST] Study together'], [
                'price' => 1, 'currency' => 'JOD', 'billing_interval' => 'none', 'is_active' => true,
                'features' => ['rooms' => ['create' => true, 'max_participants' => 10], 'camera' => ['custom_backgrounds' => true]],
            ]);
            $subscription = $user->subscriptions()->where('plan_id', $plan->id)->firstOrNew();
            $subscription->forceFill([
                'plan_id' => $plan->id, 'status' => 'active', 'starts_at' => now(), 'ends_at' => now()->addDay(),
                'canceled_at' => null,
            ])->save();
        });
        $this->info('Local hosting enabled for one day. No payment was made and no payment provider was contacted.');
        return self::SUCCESS;
    }
}
