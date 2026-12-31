# Use Chunked locally

## Start the app

From the project root, run `npm run dev` (or `npm run dev:basic` without study media). The web app and Laravel API use the origins configured in `client/.env.local` and `server/.env`. Keep `FRONTEND_URL` in `server/.env` set to the web app origin so Stripe returns to Settings after payment. Run `cd server` followed by `php artisan migrate` after pulling database changes.

## Demo accounts

The local-only `ChunkedDemoSeeder` creates three admin accounts (`admin1@chunked-demo.test` through `admin3@chunked-demo.test`) and user accounts starting with `user001@chunked-demo.test`. Their **demo-only** password is `ChunkedDemo!2026`. Create them from `server` with `php artisan db:seed --class=ChunkedDemoSeeder`. The seeder is restricted to local/testing environments. These credentials do not describe any existing production admin account; change the password if using the demo data beyond a private local environment. The ordinary `DatabaseSeeder` instead creates `test@example.com` with the factory password `password`, as a regular user.

## Stripe test payments

Stripe Checkout is hosted by Stripe. A signed-in, verified **user** opens a paid feature or plan comparison and presses **Subscribe**. The app checks the selected plan's Stripe Price, creates a subscription Checkout session, and redirects to Stripe. A signed webhook confirms the subscription before paid access is granted. The return URL alone cannot grant access. Existing subscribers use **Manage subscription** to open Stripe's customer portal.

To enable test Checkout:

1. In your own Stripe account, use **test mode** and copy a test secret API key to `STRIPE_SECRET_KEY` in the private `server/.env`. Keep `STRIPE_LIVE_ENABLED=false`.
2. Create a recurring test Price for each paid plan you want to sell. Set its currency, amount, and monthly or yearly interval to match the plan. For example, a 3.49 USD monthly plan has a Stripe `unit_amount` of **349**. In Chunked's admin **Plans** editor, paste that Price's `price_...` ID into **Stripe recurring price ID**. For a local development database, `cd server` then `php artisan chunked:setup-stripe-test-prices` creates matching test Prices for active paid plans that do not already have one. The command only accepts a local environment and a `sk_test_...` key.
3. Configure Stripe's test customer portal. For local webhooks, run `npm run stripe:webhook` in a separate terminal and leave it open while testing. This uses the official [Stripe CLI](https://docs.stripe.com/cli/install) and the test key in `server/.env`; set `STRIPE_WEBHOOK_SECRET` there to the listener's `whsec_...` signing secret. For a deployed site, register its public HTTPS `/api/billing/stripe/webhook` endpoint in Stripe Workbench and use that endpoint's own signing secret. The CLI listener and a Dashboard endpoint have different signing secrets.
4. Restart the app after changing environment values. Sign in as a demo **user**, open plan comparison, and press **Subscribe**. Confirm the plan, price, currency, and billing interval on Stripe's hosted page before submitting the test payment. After return to Settings, allow the signed webhook to update access.

Stripe's [test card documentation](https://docs.stripe.com/testing) lists `4242 4242 4242 4242` for a successful Visa test payment. Use any future expiry date (for example `12/34`) and any three-digit CVC. It only works with test keys and does not move money. Never use a real card for this test.

**Current local setup:** the Stripe PHP SDK, sandbox test key, and local CLI webhook signing secret are configured. The five active local paid plans display and charge USD at the same numeric amounts previously shown in JOD, as selected by the project owner. Matching recurring test Prices have been created and verified in the connected Stripe sandbox. Run `npm run stripe:webhook` alongside the app while testing so signed events can activate subscriptions. Do not put Stripe secrets or real admin passwords in this file, React, or a commit. For broader verification steps, see [billing setup](docs/billing-setup.md).

| Active local plan | Price | Stripe test Price ID |
| --- | ---: | --- |
| Focus Plus Monthly | USD 3.49/month | `price_1UrW5REVHzQE91ZKzp3XXvhM` |
| Focus Plus Yearly | USD 34.99/year | `price_1UrW5SEVHzQE91ZKORgZWMBY` |
| Study Pro Monthly | USD 6.99/month | `price_1UrW5TEVHzQE91ZKxYxvNx4X` |
| Study Pro Yearly | USD 69.99/year | `price_1UrW5UEVHzQE91ZK3pwyzk3Q` |
| Premium Yearly | USD 39.05/year | `price_1UrW5QEVHzQE91ZKznKRGwVg` |

## PayPal sandbox test payments

PayPal Checkout supports Chunked's local sandbox-only USD purchases and test subscriptions. Real PayPal payments are not enabled.

### What testers can enter

1. Visit the [PayPal Developer sandbox accounts page](https://developer.paypal.com/dashboard/accounts). Sign in to your own developer account.
2. Select or create a **Personal** sandbox test account (buyer). Use the account's generated email and password from **View/Edit Account**, not your real PayPal login. Its sandbox balance is simulated.
3. In Chunked, choose a paid item or subscription and select **Continue to PayPal**. Verify the amount on the sandbox checkout page before approving the simulated payment.
4. If PayPal offers a guest card option, use the official [PayPal test card generator](https://developer.paypal.com/credit-card-number-generator). PayPal also publishes test Visa number `4012000033330026` for sandbox card integrations; use a future expiry (e.g. `12/34`) and three-digit CVV (e.g. `123`). Guest card availability varies; use a Personal sandbox account for normal PayPal Checkout and subscriptions.

### Stripe quick test card

| Field | Test value |
| --- | --- |
| Number | 4242 4242 4242 4242 |
| Expiry | 12/34 |
| CVC | 123 |
| Cardholder | Any test name |

These are public, fictitious test values; do not use them in a live payment form. Never enter a real payment card during sandbox testing.

### Developer setup

For local development, only an explicitly enabled loopback sandbox configuration can test checkout without a public webhook. For a deployed beta, the backend needs a registered, signature-verified HTTPS webhook and matching sandbox subscription plan IDs. Follow [PayPal sandbox setup](docs/PAYPAL_SANDBOX.md). Each developer keeps their own sandbox API credentials, webhook secrets, and buyer passwords outside Git. For group testing, share dedicated sandbox buyer credentials privately, not in this public document.
