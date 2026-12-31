# Landing page, password recovery, and admin operations

Implemented 28 December 2026. Existing React JSX, Tailwind, Redux and Laravel services are reused. No new package, purchased service, external music, or deployment was added.

## Public experience

- `/` is now the landing page; `/login` and `/register` retain the existing authentication forms.
- The landing page includes a clickable day illustration, local focus-timer preview, feature switcher, FAQ, and real account links. Its checkbox/timer previews do not create tasks, start a real focus session, or send requests to AI.
- Logo animation, a slowly rotating orbit, gentle floating elements and scroll reveals provide motion. Reduced-motion preferences disable decorative motion and scroll reveals. Content remains available if IntersectionObserver is unavailable.
- Public language can switch between English and Arabic. The public preference is stored separately from account settings, so changing it does not silently change a signed-in user's saved language.
- Colors use the existing theme tokens. The root's old sample-page heading sizing is excluded from the new public pages.
- The landing page does not claim unverified participant capacity, invented testimonials, customer counts, or published prices.
- The guest-planner/import decision in `product-decisions.md` remains its own feature. The illustration is not a replacement for that full planner. New users currently follow account creation before saving real plans.

## Password recovery

1. Select **Forgot password?** from sign-in, or open `/forgot-password`.
2. Submit an email address. Laravel's existing password broker sends the notification for a known account. Existing, unknown and recently requested accounts receive the same visible confirmation.
3. The email opens `/password-reset/{token}?email=...`. The address is URL-encoded, including plus signs. `/reset-password/{token}` is also accepted by React.
4. Submit and confirm the new password. Laravel validates the token, expiration, email and password. The token cannot be reused after success.
5. Sign in again. Resetting rotates the remember-me token and removes the user's existing sessions when using the configured database session driver. Other session drivers would need their own invalidation design.

Request endpoints have route-level rate limits in addition to the broker's per-address cooldown. Form passwords and reset tokens are not stored in local/session storage. Page referrers send only the origin, avoiding reset paths in referrer headers. The flow uses Laravel's established password broker; it does not implement a custom token format.

### Live email setup still required

`/admin/system` shows the selected mail transport. The log/array transports do not deliver to an inbox. Configure a real mail provider in the server environment with the correct sender, and make sure `FRONTEND_URL` points to the actual frontend. Restart the server after configuration changes. Keep credentials private. Never commit real mail passwords or keys.

Tests fake notifications rather than sending real mail. Inbox arrival, spam handling, production HTTPS, mail-provider quotas and the real deployment URL have not been verified.

## Admin delivery

| Area | Behavior |
| --- | --- |
| Overview | Real account, registration, activity, paid-subscriber, unverified-account and open-room counts; registration chart; retry on load failure |
| Users | Search by name/email, filter role and verification, paginate, inspect task/habit/goal/session counts and recent subscription status |
| Rooms | Filter public/private and fixed/hosted rooms; inspect fresh participant counts; confirm closing a hosted room |
| Fixed rooms | Protected against administrator closure in this interface; their configured policies and permanent existence remain managed by the existing room service |
| Plans | Enable/disable plans; set daily AI requests as well as existing room, Watch, camera and freeze allowances |
| Themes | Existing free/paid/specific-plan theme access and palettes are preserved |
| System | Read-only mail, queue, media/watchdog, AI and billing configuration indicators; no secrets returned |

All added operational APIs use the existing authenticated admin middleware. User detail responses omit passwords, personal task/journal text and provider subscription identifiers. Room listings omit invite codes, links, chats and media credentials. Closing a hosted room is recorded with administrator and room IDs in the application log. No room was closed or password-reset email sent to a real user during implementation.

### Plan-based AI requests

`features.ai.daily_requests` is an integer from 0 to 1000. Zero disables AI requests for that allowance. Defaults remain five; adding this control does not automatically increase an existing plan's allowance.

- Active paid subscriptions use their active plans' allowances. Multiple active paid plans use the highest allowance, not their sum.
- Expired, future and inactive subscriptions do not grant paid allowances.
- Free accounts use the most recently created active zero-price plan. If no active free plan exists, `services.gemini.daily_limit` remains the fallback.
- Plan names are labels, not permission checks. Renaming a plan does not change its feature keys.
- Daily usage remains shared across tools and atomically reserved before a provider request. Lowering a limit does not erase previously consumed requests. Existing admin accounts retain their previous unlimited status.

System indicators show configuration, not an assurance of external service health or verified live payments. Payment-provider integration remains subject to the existing billing launch checklist.

## Verification

- Full automated suite: 65 client tests and 189 Laravel tests, with 1633 assertions, passed.
- Seven new backend tests cover reset response privacy, request throttling, URL encoding, valid/expired/invalid/reused tokens, password confirmation, database session invalidation, admin authorization, private-field exclusions, user filters, room closure, permanent-room protection and plan quota resolution.
- The public/recovery/admin changes build successfully. Targeted lint is clean apart from the existing plan page's initial-load effect warning.
- English/Arabic public dictionary interpolation was checked. Browser, screen, real mail, real media cleanup and live payment-provider verification were not performed.

## Manual review

- [ ] Review `/` on phone and desktop; click the day checkboxes, feature tabs, timer start/pause, FAQ and account links.
- [ ] Switch English/Arabic and light/dark system appearance. Verify layout and mixed-language names.
- [ ] Enable reduced motion and confirm all content stays readable.
- [ ] Request and open an actual reset email with a disposable test account; complete reset and sign in again.
- [ ] Try an expired/reused link and request a replacement.
- [ ] Test reset throttling and a temporary network error.
- [ ] Search/filter users; inspect a user's aggregate details and subscription statuses.
- [ ] Change a test plan's AI allowance, verify a free and paid account, then restore the desired allowance.
- [ ] Review room filters with two test accounts. Cancel closure once, then confirm closure of a hosted test room. Confirm a fixed room cannot be closed.
- [ ] Review `/admin/system` against the actual deployment settings without exposing credentials.

Existing unrelated notes in `errors/` remain separately tracked.
Reference for the existing recovery service: [Laravel 12 password reset documentation](https://laravel.com/docs/12.x/passwords).

## Shared public light/dark mode

The landing, password recovery, login and registration pages now have a shared sun/moon toggle. The explicit choice is stored as `chunked:public-theme` in local storage and follows navigation/reload and storage events in other tabs. Before a manual choice, these pages follow the system color scheme. If storage is blocked, an in-memory choice still survives navigation. This preference does not write to a user's saved workspace theme or the admin theme. Login form, inputs, footer, primary buttons and side panel use the same public palette. Visual contrast and navigation remain on the manual review list.
