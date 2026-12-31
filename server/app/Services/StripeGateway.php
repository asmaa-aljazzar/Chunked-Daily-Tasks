<?php

namespace App\Services;

// The official SDK owns request authentication and webhook signature verification.
class StripeGateway
{
    public function ready(): bool
    {
        $key = (string) config('services.stripe.secret');
        $webhookSecret = (string) config('services.stripe.webhook_secret');
        $allowedKey = str_starts_with($key, 'sk_test_') || (str_starts_with($key, 'sk_live_') && (bool) config('services.stripe.live_enabled'));
        return class_exists(\Stripe\StripeClient::class) && $allowedKey && str_starts_with($webhookSecret, 'whsec_');
    }
    private function client(): object
    {
        abort_unless($this->ready(), 503, 'Stripe checkout is not configured yet.');
        return new \Stripe\StripeClient(config('services.stripe.secret'));
    }
    public function price(string $id): array { return $this->client()->prices->retrieve($id, [])->toArray(); }
    public function checkout(array $input, string $key): array { return $this->client()->checkout->sessions->create($input, ['idempotency_key' => $key])->toArray(); }
    public function checkoutSession(string $id): array { return $this->client()->checkout->sessions->retrieve($id, [])->toArray(); }
    public function subscription(string $id): array { return $this->client()->subscriptions->retrieve($id, ['expand' => ['latest_invoice']])->toArray(); }
    public function event(string $body, string $signature): array
    {
        abort_unless($this->ready() && config('services.stripe.webhook_secret'), 503, 'Stripe webhooks are not configured yet.');
        return \Stripe\Webhook::constructEvent($body, $signature, config('services.stripe.webhook_secret'))->toArray();
    }
    public function portal(string $customer, string $returnUrl): string { return $this->client()->billingPortal->sessions->create(['customer' => $customer, 'return_url' => $returnUrl])->url; }
}
