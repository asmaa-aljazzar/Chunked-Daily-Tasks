<?php

namespace App\Console\Commands;

use App\Models\Plan;
use Illuminate\Console\Command;
use Stripe\StripeClient;

class SetupStripeTestPrices extends Command
{
    protected $signature = 'chunked:setup-stripe-test-prices';

    protected $description = 'Create recurring Stripe sandbox prices for active local plans that have no price ID';

    public function handle(): int
    {
        $secret = (string) config('services.stripe.secret');
        if (! app()->environment('local') || ! str_starts_with($secret, 'sk_test_')) {
            $this->error('This command requires a local environment and a Stripe test secret key.');
            return self::FAILURE;
        }

        $stripe = new StripeClient($secret);
        foreach (Plan::where('is_active', true)->where('price', '>', 0)->whereNull('stripe_price_id')->orderBy('id')->get() as $plan) {
            if (! in_array($plan->billing_interval, ['month', 'year'], true)) {
                $this->warn("Skipped {$plan->name}: billing interval must be month or year.");
                continue;
            }

            $product = $stripe->products->create([
                'name' => $plan->name,
                'metadata' => ['chunked_plan_id' => (string) $plan->id],
            ], ['idempotency_key' => "chunked-local-plan-{$plan->id}-product"]);

            $factor = in_array($plan->currency, ['BIF','CLP','DJF','GNF','JPY','KMF','KRW','MGA','PYG','RWF','UGX','VND','VUV','XAF','XOF','XPF'], true) ? 1 : 100;
            $amount = (int) round((float) $plan->price * $factor);
            $price = $stripe->prices->create([
                'product' => $product->id,
                'unit_amount' => $amount,
                'currency' => strtolower($plan->currency),
                'recurring' => ['interval' => $plan->billing_interval],
                'metadata' => ['chunked_plan_id' => (string) $plan->id],
            ], ['idempotency_key' => "chunked-local-plan-{$plan->id}-price-".hash('sha256', "{$plan->currency}:{$amount}:{$plan->billing_interval}")]);

            $plan->update(['stripe_price_id' => $price->id]);
            $this->info("{$plan->name}: {$price->id}");
        }

        return self::SUCCESS;
    }
}
