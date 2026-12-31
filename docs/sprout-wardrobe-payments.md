# Sprout wardrobe purchases

The dedicated Pet Settings page has three access types:

- Free: immediately available.
- Premium: unlocked by an eligible active plan; access ends with the plan.
- Individual purchase: permanent account ownership, independent of Premium.

Current one-time checkout prices (USD Stripe presentment; JOD reference prices are approximate):
- Explorer hat: USD 1.75 (about JOD 1.25).
- Star glasses: USD 1.05 (about JOD 0.75).
- Bow tie: USD 1.40 (about JOD 1.00).

The configured Stripe test account rejected JOD presentment; USD test Checkout creation was verified. The exact amount and currency are always shown before checkout. To accept direct JOD in the future, enable JOD on the actual merchant Stripe account first, then set STRIPE_SPROUT_CURRENCY=JOD. Never silently change the charge currency.

The app opens Stripe-hosted Checkout only when the user clicks Continue to Stripe. No card data enters Chunked. Stripe test keys do not charge real money. Real transactions require the merchant's live credentials, a configured signed webhook, and an intentional STRIPE_LIVE_ENABLED=true. Keep test and live credentials and data separate.

Purchase order amounts are calculated on the server, not accepted from the client. Signed webhook delivery and the authenticated return status both retrieve Stripe's canonical Checkout Session; only a matching paid, completed session creates an ownership row. Duplicate attempts reuse a pending checkout and duplicate events cannot create another grant. The item is tagged Owned once confirmed.

Suggested future feature (not implemented yet): points earned through genuine Chunked activity, separate from real-money pricing. Use an append-only points ledger with atomic redemptions, account ownership grants and optional expiry timestamps to support a one-day rental or permanent ownership of selected themes and clothes. Purchased items remain independent of Premium, and earned points must never be granted just for opening a page.

## Themes and decorations
Seasonal testing is closed. Unowned off-season collections and linked themes are hidden until their date/event arrives. One-time permanent ownership overrides seasonal date hiding for active items; an admin-deactivated item cannot be equipped. Premium permits eligible included items but does not grant individual ownership.

Permanent decoration catalog: Starry night and current eligible events remain Free; Firelight is Premium; Flowing water is an individual USD 1.75 purchase. Non-seasonal themes Quiet forest (Premium) and Twilight aurora (USD 1.75 individual purchase) demonstrate the same access model. Administrators configure tiers and individual prices. The unified cosmetic ownership and checkout tables preserve previous pet purchases and also hold theme/decoration keys. Legacy Sprout endpoint remains compatible, and generic cosmetic checkout uses the same verified Stripe return and signed webhook fulfillment.