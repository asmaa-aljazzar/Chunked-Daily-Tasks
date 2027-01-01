# Chunked completion checklist

This checklist tracks the remaining launch-readiness work, not a claim that the private beta is already production-ready. Test with disposable fixtures or expressly authorized test accounts; never use real payments or production tester records for mutations. Current AWS private beta release: `27a9d8a` (2027-01-01, health 200, both additive migrations ran).

## 1. Complete user and admin workflows

- [x] Automated account-access verification: beta request/approval rules, registration, login, email verification, reset, onboarding, avatar and room invitation continuation (47 Laravel tests, 354 assertions; isolated database). Local browser flows for regular and invite-only registration, verification and shared room links passed.
- [x] Onboarding custom-rhythm preference follows Premium or Testing ON; checked 320px English free, 390px Arabic Testing ON and 1280px desktop. Local change, not yet deployed.
- [x] Task suggestion improvements: compact usage tooltip; notebook consent enforced server-side; estimated effort for a draft, split steps and AI-generated goal tasks, editable after acceptance. Count stays app-wide. Synthetic EN/AR desktop/mobile checks passed; live provider response quality still needs tester feedback.
- [x] Chunk countdown: saved opt-in under Settings > Preferences, time-range setup for the active rhythm, minutes remaining respecting local time and overnight intervals. Daytime collection: automatic cycle plus optional light/dark override for all six phases, with contrast tests. Local additive migrations applied; not yet deployed.
- [x] Special Collections show four cards before internal scrolling; wheel input hands off to the page at both ends. Settings navigation stays sticky within its content column and stops before the footer. Verified using desktop and narrow EN/AR browser fixtures. Testing ON now persists for the eligible account across sign-ins without giving ordinary users or production users access. Additive local migration applied.
- [ ] Verify signed-in user flows in order: Overview and Day; rhythms and chunks; tasks and checklists; habits; goals; reflections; Insights; prayer/local time; Focus Room and Study Together; profile/pet; appearance, plan and cosmetic ownership; Contact Us.
- [ ] Verify admin workflows: Overview, users and access, beta approvals, feedback, plans, themes/decorations, rooms and system settings. Include mobile/tablet and error/empty states. Beta invite links currently must be copied and shared privately; consider an explicit Send invitation email action.
- [ ] Test on actual Android/iPhone, including keyboard, touch, language direction, accessibility, timer persistence, camera/mic permissions and sandbox payment flow. Browser viewport checks are not physical-device sign-off.

## 2. Notifications

- [ ] In-app notifications, preferences and read/unread state.
- [ ] Task, habit and focus reminders with local-time scheduling, quiet hours and opt-in controls.
- [ ] Admin announcements and notification history with clear audience selection.
- [ ] Web Push subscriptions and delivery; explicitly request permission and support unsubscribe.

## 3. Installable PWA

- [ ] Manifest, icons, standalone install and Android/iOS installation guidance.
- [ ] Safe caching (do not cache private API/auth responses), update prompt that does not interrupt a focus session, sensible offline state.
- [ ] Verify real-phone install, updates and notifications.

## 4. Landing page

- [ ] Install Chunked CTA and simple platform instructions when install works.
- [ ] Interactive previews of planning, Focus Room, habits and journal; retain animated desk hero.
- [ ] Showcase themes, animated decorations and customizable Sprout outfits, including optional paid collections.
- [ ] Clear Free vs Premium comparison, beta access, feedback, privacy and optional notifications.

## 5. Final release

- [ ] Final functional, security, accessibility and performance QA; verify server configuration and payment sandbox/live boundaries.
- [ ] Build, deploy and verify health, migrations, backups and asset release.
- [ ] Invite testers and review their feedback before a public launch.
