# Optional Stripe setup and testing

Status on 27 December 2026: checkout, portal, webhook and entitlement synchronization code exists. The official Stripe PHP SDK is not installed locally because the dependency host was unreachable. Purchases remain unavailable until the SDK, test credentials and plan prices are configured. Mocked tests do not prove a real payment works.

## Setup on a computer with dependency access

1. From `server`, install the official dependency: `composer require stripe/stripe-php`. Do not disable Composer security-advisory blocking.
2. Configure `STRIPE_SECRET_KEY` with a test secret and `STRIPE_WEBHOOK_SECRET` with the webhook endpoint's signing secret in your private environment. Keep `STRIPE_LIVE_ENABLED=false`. Never put a secret in React or commit it.
3. Set Laravel's existing frontend URL to the actual app origin. Apply migrations with `php artisan migrate`, then restart the normal root `dev` command if configuration changed.
4. Create a recurring **test-mode** Price for each paid plan you want to offer. In the admin plan editor set its `stripe_price_id`. Local amount, currency and month/year interval must match that Price. Configure the customer billing Portal in Stripe test mode.
5. Deliver signed test events to `POST /api/billing/stripe/webhook` using Stripe's official local forwarding tooling or a configured HTTPS test endpoint. Use that destination's signing secret. Enable subscription created/updated/deleted, invoice paid/payment failed, and Checkout completed/async-payment-succeeded events as applicable.

Only the Stripe webhook endpoint is exempted from browser CSRF checks; its own signature verification is required. User checkout and portal routes still require authenticated, verified accounts. Live secrets are rejected unless live billing is explicitly enabled.

## Required test-mode checks

- Compare Free and every active paid plan; confirm an unconfigured price cannot be purchased.
- Start Checkout. Confirm amount/currency/interval are server-controlled and altered frontend fields do not lower the price.
- Retry the same checkout request key; it must reuse that session. Test expired attempts and canceled checkout.
- Complete a provider test payment. Check that the signed webhook updates the right user and that returning to Settings refreshes access. A manually entered `?checkout=success` must not grant access.
- Replay the same signed event and deliver events out of order; access must reflect the current provider subscription rather than an old event snapshot.
- Test unpaid, failed, canceled and expired subscriptions. Confirm paid features cannot be gained by calling their APIs directly.
- Open the billing Portal for the signed-in user's own customer. Confirm another account cannot use that user's customer reference.
- Test two different checkout attempts before either finishes. Production must define how to expire earlier open sessions and prevent multiple simultaneously purchased subscriptions; current request-key idempotency only deduplicates one attempt.
- Confirm cancellation, renewal, taxes, refunds, receipts, customer support and retention policies before enabling real purchases.

## What automated tests cover

Laravel tests use a mocked Stripe gateway. They cover server-owned pricing, one-request idempotency, no access grant from a redirect, canonical subscription status, duplicate-event receipts, invalid-signature error handling, unpaid invoice rejection and missing configuration. They do **not** exercise the real SDK's signature verification, Stripe's network API, the hosted checkout/portal or real concurrent provider deliveries.

Official references: [subscription webhooks](https://docs.stripe.com/billing/subscriptions/webhooks), [webhook endpoints and signatures](https://docs.stripe.com/webhooks), [Stripe PHP SDK](https://github.com/stripe/stripe-php).
