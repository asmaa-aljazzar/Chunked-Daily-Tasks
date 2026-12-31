# PayPal sandbox (private test only)

PayPal runs against PayPal's **sandbox** hosts only, even when its credentials are supplied. It is disabled unless APP_ENV is local, testing, staging or beta and PAYPAL_SANDBOX_ENABLED is true.

## Local loopback testing

Before a private HTTPS beta deployment is available, set `PAYPAL_SANDBOX_LOCAL_CALLBACK_ONLY=true` in the local backend .env. This works only with APP_ENV=local and both APP_URL and FRONTEND_URL on loopback. A returned checkout is verified through the authenticated sandbox API; unsigned webhooks remain rejected. Asynchronous events and renewals require the registered webhook, so leave this setting false in staging.

## Configuration

1. In the official PayPal Developer Dashboard, create a **sandbox** REST app for the sandbox business account. The developer account owner must complete this step.
2. Set `PAYPAL_SANDBOX_ENABLED=true`, `PAYPAL_SANDBOX_CLIENT_ID`, `PAYPAL_SANDBOX_SECRET`, and `PAYPAL_SANDBOX_WEBHOOK_ID` as backend environment secrets (never commit or put in React). Set APP_ENV to staging for a separate private beta deployment.
3. Register the HTTPS webhook `/api/billing/paypal/webhook` on the sandbox app. Subscribe to CHECKOUT.ORDER.APPROVED, PAYMENT.CAPTURE.COMPLETED, PAYMENT.CAPTURE.PENDING, PAYMENT.CAPTURE.DENIED, BILLING.SUBSCRIPTION.ACTIVATED, BILLING.SUBSCRIPTION.UPDATED, BILLING.SUBSCRIPTION.CANCELLED, BILLING.SUBSCRIPTION.EXPIRED, BILLING.SUBSCRIPTION.SUSPENDED, BILLING.SUBSCRIPTION.PAYMENT.FAILED, PAYMENT.SALE.COMPLETED. Use the generated webhook ID, not the URL, as PAYPAL_SANDBOX_WEBHOOK_ID.
4. To test Premium, create sandbox plans with a single unlimited REGULAR cycle, monthly or yearly frequency, USD fixed price equal to the corresponding Chunked plan, no trial/setup fee/tax or quantity changes. Set `PAYPAL_SANDBOX_PLAN_IDS` to a JSON mapping of local plan IDs to PayPal `P-...` IDs, e.g. `{"2":"P-..." }`. The backend compares the live sandbox plan to its own price before subscription approval.
5. Run the normal pending migrations on the beta DB (migration `2026_12_31_120100_add_paypal_sandbox_checkouts.php` adds a separate checkout table and the PayPal subscription provider). Never use production data for sandbox testing.
6. Use a sandbox *personal* buyer account, distinct from the merchant sandbox account. Test approval, cancel, and returning to Chunked. Sandbox balances are simulated; **no real money is received**. USD is the only currency supported by this integration; JOD remains on the existing card path where available. Live PayPal setup is a separate production-readiness task.

Owner association uses a server-stored local UUID, not callback parameters. One-time access requires a matching canonical order and completed capture. Premium requires a matching canonical active subscription and completed transaction for the current billing period. Webhooks are signature verified, duplicate events deduplicated, and provider switch is blocked while a conflicting checkout is unresolved.

Signed webhook and callback flows are covered by fake HTTP tests in `tests/Feature/PayPalSandboxBillingTest.php`. Refund handling, live settlement/payouts, end-to-end sandbox onboarding, and production activation require separate validation.

Official references:
- https://developer.paypal.com/docs/api/orders/v2/
- https://developer.paypal.com/docs/api/subscriptions/v1/
- https://developer.paypal.com/docs/api/webhooks/v1/
