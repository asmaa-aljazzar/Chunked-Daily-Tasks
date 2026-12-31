# Focus Room fixes from the user's error notes

Source: `FOCUS_ROOM_ERRORS.md`. Checked entries below mean implemented/documented, not manually passed in a browser. Preserve unchecked Notion tests: an unchecked item can be an error **or** still untested. User-confirmed checks are history, not evidence that a changed implementation has been retested.

## Stage 1 — camera and room reliability
- [x] Resolve asynchronous camera device IDs before saving/reusing them (Promise cloning error).
- [x] Keep this tab's media reservation identity stable across reconnects; retain cross-tab protection.
- [x] Large left camera preview / settings right; centered name | microphone state; camera settings menu; required-camera toast Leave action.
- [x] Compact room timer and controls so they remain reachable without outer scrolling.

## Stage 2 — backgrounds, sound, and Watch
- [x] Preview-based background chooser, full-width centered tabs, styled device upload, typed/inferred links with embedded action, validate before selecting.
- [x] Separate YouTube Watch from page backgrounds; page color independent of scene; TV layout; video queue and playlist; owner-synchronized shared Watch; backend premium limits.
- [x] Icon tile sound mixer, immediate playback, persistence across room changes, compact prev/next/mute controls and provider playlist controls; no pause on outside click.
- [x] Timer cues, optional ticking, private-room join cue; reuse/generate original cues, never download protected music.

## Stage 3 — timer behavior
- [x] Tab title/countdown, immediate duration updates preserving elapsed time, scope-based session limits, remembered auto-start, autosave, reset-today confirmation, goal celebration/gold overflow.

## Stage 4 — tasks and drafts
- [x] Bounded checklist scroll, clearer vertical chunk toggle/Follow time, Unassigned, task edit/reorder, step reorder, quick-create goal.
- [x] Durable form draft, close-choice confirmation, whitespace validation, bounded create-step list, premium opt-in AI suggestions using authorized context.
- [x] Study together uses real Day/chunk tasks alongside room lists; selective list sharing and clear task controls.

## Stage 5 — room entry and polish
- [x] Six-letter room codes with copy next to title; direct invite URLs retained; owner/default-room labels; bounded public room list and loading.
- [x] Re-entry confirmation after refresh, signup invite continuity, room/personal settings grouping.
- [x] Safe near-full/full test fixtures, private-room join cue, dashboard partial loading/skeleton.

## Stage 6 — documentation and test organization
- [x] Save question answers in `FOCUS_ROOM_ANSWERS.md` and root plan/feature matrix.
- [x] Move general-site requests into categorized error notes, preserving screenshots and originals.
- [x] Verify changes; move only user-checked tests into Finished tests and keep remaining/retest work visible in Notion.

Future camera decorations/store remain a backlog idea. No paid services or Stripe subscription purchases are authorized by this work.

## Verification and handoff - 26 December 2026

- Laravel: **163 tests passed, 1,436 assertions**, including explicit Day-task sharing/privacy, six-minute duration preservation, own-day history reset, full-room fixtures, Watch entitlement expiry and reflection-context consent.
- Client logic: **28 tests passed**, including asynchronous device-ID sanitization and elapsed-time/goal calculations.
- Production Vite build passed. Targeted lint has no errors; one existing resource-hook set-state-in-effect warning remains in extracted `useMediaUrl.js`. The wider project has unrelated pre-existing lint warnings.
- No browser, screen inspection, device playback, live two-account media or provider playback was used for verification. Those remain manual checks in `RETEST_AFTER_FIXES.md` and Notion.
- Notion Focus room: https://app.notion.com/p/442de191c21a80d9a2b6f45e08249f8c
- Created Finished tests child: https://app.notion.com/p/442de191c21a810e8e64d4ef51bdad20
- Moved exactly **106 user-checked checks** with their original wording; preserved **211 original unchecked checks** (including the custom todo asking how to test unavailable media). Added **22 unchecked retest checks**. Historical checked behavior can be superseded by the new code/autosave/scrolling UI; it is not current-version certification.
- Real local near-full/full fixtures were created for the requested local account. They expire after 15 minutes; recreate with `php artisan study:fixtures YOUR_LOCAL_ACCOUNT_EMAIL` from `server`.
- General-site requests are categorized in `errors/General`, with original `errors/other.md` preserved in `errors/archive/other-original.md`. This backlog is still open.
- Access matrix: root `FEATURE_ACCESS.md`. User questions: `FOCUS_ROOM_ANSWERS.md`. New concepts: `docs/study-together-learning-notes.md`.

## Explicit limits

Room rollout remains six people. No 200-person capacity or live provider/device testing is claimed. No protected recordings were fetched; new cues are original short interface tones. Stripe checkout, a universal paid-feature upgrade flow, configurable AI quotas/themes, the wider site backlog, OpenRouter migration, and camera-decoration purchases were not implemented in this Focus Room error batch. Existing task AI still uses its inspected Gemini integration; outbound AI was mocked in tests. No new paid service was purchased.