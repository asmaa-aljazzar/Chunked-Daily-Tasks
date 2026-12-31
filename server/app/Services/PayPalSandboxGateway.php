<?php

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class PayPalSandboxGateway
{
    private const BASE = 'https://api-m.sandbox.paypal.com';
    private ?string $accessToken = null;

    public function ready(): bool
    {
        return app()->environment(['local','testing','staging','beta'])
            && (bool) config('services.paypal_sandbox.enabled')
            && (bool) config('services.paypal_sandbox.client_id')
            && (bool) config('services.paypal_sandbox.secret')
            && ((bool) config('services.paypal_sandbox.webhook_id') || $this->localCallbackOnly());
    }

    // A private loopback development checkout can verify a return by querying
    // the canonical sandbox API directly. A deployed environment must have a
    // registered webhook for asynchronous payment and subscription changes.
    public function localCallbackOnly(): bool
    {
        if (!app()->environment('local') || !config('services.paypal_sandbox.local_callback_only')) return false;
        $loopback = ['localhost','127.0.0.1','[::1]'];
        return in_array(parse_url(config('app.url'), PHP_URL_HOST), $loopback, true)
            && in_array(parse_url(config('app.frontend_url'), PHP_URL_HOST), $loopback, true);
    }

    public function planIds(): array
    {
        $mapping = json_decode((string) config('services.paypal_sandbox.plan_ids', '{}'), true);
        return is_array($mapping) ? array_filter($mapping, fn ($id) => is_string($id) && preg_match('/^P-[A-Z0-9]+$/D', $id)) : [];
    }

    private function token(): string
    {
        abort_unless($this->ready(), 503, 'PayPal sandbox checkout is not configured yet.');
        if (!$this->accessToken) {
            $response = Http::withBasicAuth(config('services.paypal_sandbox.client_id'), config('services.paypal_sandbox.secret'))
                ->asForm()->acceptJson()->connectTimeout(4)->timeout(12)
                ->post(self::BASE.'/v1/oauth2/token', ['grant_type' => 'client_credentials']);
            abort_unless($response->successful() && is_string($response->json('access_token')), 502, 'Could not connect to PayPal sandbox.');
            $this->accessToken = $response->json('access_token');
        }
        return $this->accessToken;
    }

    private function request(string $method, string $path, array $body=[], ?string $idempotency=null): array
    {
        $request = Http::withToken($this->token())->acceptJson()->asJson()->connectTimeout(4)->timeout(20);
        if ($idempotency) $request = $request->withHeaders(['PayPal-Request-Id' => $idempotency]);
        $response = $method === 'GET' ? $request->get(self::BASE.$path, $body) : $request->post(self::BASE.$path, $body ?: (object) []);
        abort_unless($response->successful(), 502, 'PayPal could not complete this request. Try again shortly.');
        return $response->json() ?? [];
    }

    public function createOrder(array $body, string $key): array { return $this->request('POST','/v2/checkout/orders',$body,$key); }
    public function order(string $id): array { return $this->request('GET','/v2/checkout/orders/'.rawurlencode($id)); }
    public function capture(string $id, string $key): array { return $this->request('POST','/v2/checkout/orders/'.rawurlencode($id).'/capture',[],$key); }
    public function plan(string $id): array { return $this->request('GET','/v1/billing/plans/'.rawurlencode($id)); }
    public function createSubscription(array $body,string $key): array { return $this->request('POST','/v1/billing/subscriptions',$body,$key); }
    public function subscription(string $id): array { return $this->request('GET','/v1/billing/subscriptions/'.rawurlencode($id)); }
    public function transactions(string $id, string $start, string $end): array { return $this->request('GET','/v1/billing/subscriptions/'.rawurlencode($id).'/transactions',['start_time'=>$start,'end_time'=>$end]); }
    public function cancelSubscription(string $id): void { $this->request('POST','/v1/billing/subscriptions/'.rawurlencode($id).'/cancel',['reason'=>'Cancelled by the Chunked account owner.']); }

    public function approvalUrl(array $remote): string
    {
        foreach ($remote['links'] ?? [] as $link) {
            if (!in_array($link['rel'] ?? '', ['approve','payer-action'],true)) continue;
            $url = $link['href'] ?? '';
            $parts = parse_url($url);
            if (($parts['scheme'] ?? '') === 'https' && ($parts['host'] ?? '') === 'www.sandbox.paypal.com' && !isset($parts['user']) && !isset($parts['pass']) && !isset($parts['port'])) return $url;
        }
        abort(502, 'PayPal sandbox approval link is unavailable.');
    }

    public function verify(Request $request): bool
    {
        if (!filled(config('services.paypal_sandbox.webhook_id'))) return false;
        $fields = ['auth_algo'=>'PayPal-Auth-Algo','cert_url'=>'PayPal-Cert-Url','transmission_id'=>'PayPal-Transmission-Id','transmission_sig'=>'PayPal-Transmission-Sig','transmission_time'=>'PayPal-Transmission-Time'];
        $event=json_decode($request->getContent(),true);
        if (!is_array($event)) return false;
        $body=['webhook_id'=>config('services.paypal_sandbox.webhook_id'),'webhook_event'=>$event];
        foreach ($fields as $key=>$header) {
            if (!$request->header($header)) return false;
            $body[$key]=$request->header($header);
        }
        return ($this->request('POST','/v1/notifications/verify-webhook-signature',$body)['verification_status'] ?? '') === 'SUCCESS';
    }
}
