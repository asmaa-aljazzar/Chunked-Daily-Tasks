# Private beta access

The normal landing page is shareable. When `BETA_INVITE_ONLY=true`, new visitors see Request beta access instead of Create account.

1. Visitor opens `/beta-access` and submits name, email, optional feedback focus and acknowledgment to use sample data.
2. Laravel stores one pending request per email. Repeated submissions never reveal the request status.
3. Admin opens **Beta requests**, approves a request and copies the invitation link. Send it privately to the approved tester. No email is automatically sent by approval.
4. The invitation expires after seven days. Its first signup must use and verify the approved email; the remaining registrations can use distinct test emails (up to five accounts total). Each account must still verify its email. The admin can close the link early, or renew an unexhausted link, invalidating the previous URL.
5. `BetaAdmission` validates the token hash, expiry and use count in the same database transaction as account creation. A beta-admission middleware guards authenticated routes, and the login controller rejects unapproved accounts. Admins and explicitly designated pre-existing accounts remain allowed.

## Code path
- React public page: `client/src/pages/public/BetaAccess.jsx`; landing/auth links use `client/src/features/beta/useBetaAccess.js`.
- Admin review: `client/src/pages/admin/BetaRequests.jsx`.
- Laravel request/approval API: `server/app/Http/Controllers/BetaAccessController.php`, routes in `routes/api.php` and `routes/admin.php`.
- Database: `beta_access_requests` tracks requests and invitation limits; `beta_access_admissions` records each admitted account. Only hashes, not raw invitation tokens, are stored.
- Registration: `RegisteredUserController` and `BetaAdmission`; sign-in and API eligibility are enforced server-side.

## Staging setup
- Use a fresh database and an admin account created by the owner. Never seed personal local data or import its account allowlist.
- Set `APP_ENV=staging`, `APP_DEBUG=false`, `BETA_INVITE_ONLY=true`, and `BETA_TESTING_ENABLED=true` only in the private beta environment. Keep `BETA_ACCESS_USER_IDS` empty for new deployments; it is for specifically authorized existing accounts only.
- Admitted accounts can enable temporary beta premium feature access via the account menu when the beta-testing flag is enabled. Testing ON is saved for that authenticated account until the user switches it OFF; the setting persists across sign-in and session renewal, but eligibility and staging configuration are rechecked on every request. Production and ineligible accounts cannot use it. It does not create a subscription or permanent purchases.
- Set up real test-environment email delivery before inviting testers; email verification is still required.
- Keep payment providers in sandbox mode. Do not share actual credentials or raw invitations publicly.
- Turn `BETA_INVITE_ONLY=false` when opening normal registration, after completing launch readiness review. Disable temporary beta entitlement separately.

## Feedback

Testers can send feedback through Contact us in the footer (public /contact or signed-in /support). The admin-only Feedback inbox supports search, filtering and New / In review / Resolved status. Guests can report sign-in problems; submissions are rate-limited. Feedback is stored privately in the deployment database, not forwarded by email. Do not include sensitive data.
