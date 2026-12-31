# Deploy Chunked as an invite-only beta

The landing and request forms can be shared; new registration and protected application access require approval. Private beta HTML sends a noindex header; this is not a substitute for authentication.

## Laravel Cloud application
Connect the GitHub repository and the tested branch (normally main), select the Laravel app root **server**. Use a patched supported PHP runtime (PHP 8.4 recommended), GD and PDO MySQL, and Node 24. Attach a separate MySQL database, shared cache/queue if needed, and a private Laravel Object Storage bucket. Never attach the local demo database.

## Build commands (from server directory)
Keep Cloud's normal Composer installation. Build the React SPA into the Laravel public directory:
```sh
npm --prefix ../client ci --include=dev
npm --prefix ../client run build -- --base=/chunked-ui/ --outDir=../server/public/chunked-ui --emptyOutDir
```
The optional Study Together camera SDK requires building client/media before the frontend build when a hosted LiveKit transport is configured. Otherwise leave media disabled. The frontend and API use the same origin; no separate Vite server is needed. Leave VITE_API_URL unset or empty.

## Deploy commands
```sh
php artisan migrate --force
php artisan db:seed --class=BetaCatalogSeeder --force
php artisan optimize
```
The catalog seeder runs only on an empty plan catalog and never creates demo users. Do not run the explicit local/demo seeders.

## Private environment settings
Use Cloud-injected database and storage variables. Keep secrets in environment settings, never in Git.
```env
APP_ENV=staging
APP_DEBUG=false
APP_URL=https://YOUR-BETA-DOMAIN
FRONTEND_URL=https://YOUR-BETA-DOMAIN
SANCTUM_STATEFUL_DOMAINS=YOUR-BETA-DOMAIN
SESSION_DRIVER=database
SESSION_SECURE_COOKIE=true
SESSION_SAME_SITE=lax
CACHE_STORE=database
QUEUE_CONNECTION=database
CHUNKED_SERVE_SPA=true
BETA_INVITE_ONLY=true
BETA_ACCESS_USER_IDS=
BETA_TESTING_ENABLED=true
BETA_TESTING_USER_IDS=
PRIVATE_UPLOAD_DISK=s3
STRIPE_LIVE_ENABLED=false
PAYPAL_SANDBOX_LOCAL_CALLBACK_ONLY=false
FOCUS_MEDIA_ENABLED=false
```
Preserve the managed APP_KEY across redeploys. The private bucket needs the Cloud-injected S3 endpoint, region, bucket and credentials. Configure an actual mail provider using MAIL_* secrets; verify email verification and password reset. Run the queue worker if needed. Do not transfer the local BETA_ACCESS_USER_IDS, database, APP_KEY, or demo accounts.

## First owner account
Run php artisan chunked:bootstrap-admin --email=YOUR_EMAIL --name="Your name" on the beta environment. An interactive session asks for a strong password. For noninteractive Cloud commands, add a temporary private CHUNKED_BOOTSTRAP_ADMIN_PASSWORD environment secret of at least 12 characters, run the command with --no-interaction, then remove the temporary secret. It does not elevate an existing regular user or replace an existing admin password.

## Sandbox payments
Register signed HTTPS endpoints after the beta URL exists:
- Stripe: /api/billing/stripe/webhook
- PayPal: /api/billing/paypal/webhook

See [Stripe setup](billing-setup.md) and [PayPal sandbox setup](PAYPAL_SANDBOX.md). Match test Stripe prices and PayPal sandbox plans to the seeded plan IDs. Leave actual payments unavailable. Never enable real charges during the beta.

## Before sharing the link
1. Check /up, landing, beta request, and admin page on the hosted hostname.
2. Approve a dedicated test invitation; register, verify email, sign in/out and reset-password. Check unapproved signup and sign-in stay blocked.
3. Test tasks, goals, habits, reflections, overview, settings, themes, pet and focus. Upload an avatar, redeploy and confirm it remains private and available.
4. Test Study Together from two separate real devices. Voice/camera need a hosted LiveKit SFU with HTTPS/WSS, verified webhook, and sufficient capacity. The localhost SFU cannot be used remotely.
5. Use sample data with AI until the AI-provider privacy/consent plan is settled. Test sandbox checkout and webhooks only.

Share the standard landing URL after these checks pass. Keep the beta separate from a future paid launch.
