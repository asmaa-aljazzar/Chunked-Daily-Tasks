$ErrorActionPreference = 'Stop'
$envFile = Join-Path $PSScriptRoot '..\server\.env'
$keyLine = Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^STRIPE_SECRET_KEY=' } | Select-Object -Last 1
if (-not $keyLine -or -not $keyLine.Substring('STRIPE_SECRET_KEY='.Length).StartsWith('sk_test_')) {
    throw 'Set a Stripe test secret key in server/.env before forwarding webhooks.'
}

$env:STRIPE_API_KEY = $keyLine.Substring('STRIPE_SECRET_KEY='.Length)
Write-Host 'Forwarding Stripe sandbox webhooks to the local Laravel API. Keep this terminal open while testing.'
npx --yes @stripe/cli listen --forward-to http://127.0.0.1:8000/api/billing/stripe/webhook --events customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.paid,invoice.payment_failed,checkout.session.completed,checkout.session.async_payment_succeeded
