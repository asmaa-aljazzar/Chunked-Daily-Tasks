# Study together verification and manual test guide

## Recorded verification, 2026-12-25

| Check | Result |
| --- | --- |
| Full Laravel suite through root `npm run test:server` | 154 passed, 1373 assertions; includes owner-only room scenes, private image sharing, invalid media links, actual GD re-encoding, and media API/signing checks |
| Root build: `npm run build` | Passed: optional media ESM bundle, React production assets, optimized Composer autoloader, and compiled Laravel views |
| Root launcher / frontend tests | 22 passed; includes timer edge snapping and room-destination retention tests; self can occupy the same sixteen-person pages without duplicates, alongside existing selective-subscription, voice, and launcher tests |
| Local image runtime and doctor | GD enabled via project-local PHP scan settings; all doctor checks passed. Laravel dev-server child passthrough was verified. The user's existing dev process must restart to inherit the settings |
| Actual LiveKit API interoperability | Authenticated `ListRooms` succeeded after fixing empty request JSON from `[]` to `{}`; one direct worker tick also succeeded |
| PowerShell process identity checks | Passed for stored tick strings, legacy ISO strings, auto-converted DateTime values, and mismatched timestamps; original user-owned processes require stopping from the user's terminal because this agent's Windows token was denied termination |
| Grid/subscription logic: `node --test src/features/focus/media/participantPage.test.js` in client | 4 passed; includes a 200-member data fixture, not live media/load |
| Main frontend production build | Passed |
| Vite development transform of optional media loader, with SDK bundle absent | Passed after changing the SDK import to a runtime URL; a production build alone did not catch the original dev-only resolution error |
| Voice signaling regressions: `node --test src/features/focus/voiceSignaling.test.js` | 5 passed: dropped messages, ordered retries/batching, rate limits, slow sends, early/unusable ICE, duplicate descriptions, and cleanup |
| Voice/membership backend regression set | 12 passed, 194 assertions; includes batched candidate delivery, immediate removal after room departure, and stale leave tokens |
| Room toolbar activity regression checks | 11 frontend tests passed across voice activity/signaling/grid; 7 targeted backend tests passed with 133 assertions, including voice-to-member identity mapping |
| Targeted room/media/frontend layout lint | No new warnings; existing FocusMedia useMediaUrl set-state-in-effect warning remains |
| PowerShell setup/start/stop syntax parsing | Passed; scripts were not installed/executed against external downloads |
| MySQL migrations | Applied locally, including safe resume after strict timestamp compatibility fix |
| Initial `php artisan study:doctor` before the user's local setup | Confirmed five fixed public rooms; originally reported missing media dependencies/configuration, worker heartbeat, and PHP GD. Dependencies and bundle have since been installed/built; worker health and GD should be rechecked with `npm run doctor` |
| Actual browser/device/media testing | Not run by the agent; browser/screen access was not requested. The combined dev launcher was checked in plan mode, not launched over the user's existing services |

The media controller tests stub signing and SFU HTTP calls. They test application authorization, scoped grants, policy transitions, duplicate-session reservations, watchdog behavior, and private uploads; they do not establish real LiveKit interoperability. The separate `StudyMediaSigningTest` now passes with the installed package.

The original agent installation attempt was blocked by network restrictions. Dependencies and the local server executable have since been installed through the user's setup. The root build now builds optional media first when its dependencies are present, then builds the main app and prepares Laravel. The client-only build still does not build optional media itself. Live device/network testing remains necessary.

The pasted setup output also reported 41 Composer security advisories affecting 11 packages. The startup patch does not resolve those dependency advisories. Audit and dependency upgrades remain a separate task; security blocking was not disabled.

## Voice recovery changes

Two browsers on one computer, signed into different accounts, reported generic connection errors. The implementation had discarded failed signaling sends and awaited negotiation inside the presence poll. Voice now has an ordered outgoing queue with retries/backoff, batched ICE candidates, per-peer serialized negotiation, and bounded ICE restart attempts. A temporarily bad ICE candidate cannot prevent answering. Session cleanup waits for a pending presence registration before releasing its token. Room departure immediately removes stale voice peers and their signals.

The interface reports connected-peer counts and distinguishes HTTP/rate-limit problems from peer negotiation problems. A successful poll clears only its own API error. These are code and simulated-protocol fixes; the agent did not open the browsers or verify actual sound between them. Retry from both browsers, use headphones, explicitly unmute one microphone, and report the exact new status if connection still fails.

## Two-user test procedure

1. Use two separate browser profiles, not two tabs sharing one account. Create/verify two test accounts. Give only the creator the local test-host entitlement. Use headphones to prevent speaker feedback.
2. Open Study together. Check Create room, Join with a link, and Browse public rooms. A free user can join but cannot create a personal room. Check that five fixed rooms exist and keep their links after everyone leaves.
3. Fill a fixed room to its rollout capacity. Confirm it disappears from available public rooms; a stale link/preview must still reject another join. When someone leaves or times out, it becomes available again. Ordinary users must not close, privatize, or take ownership of fixed rooms.
4. Create a private room. Verify title, capacity, and camera policy before creating. Paste a valid invite in the second profile; also test malformed, expired, closed, and full room links. Private rooms must never appear in the public directory.
5. Create a public room. Refresh discovery; at most ten joinable rooms should appear with title, count, capacity, and policy. Stop application activity and verify an ordinary public room disappears after five minutes. Fixed rooms stay discoverable when empty.
6. Check shared timer start/pause/phase controls, following versus personal timer, attendance history, shared task lists, chat permission, and message recovery after refresh. Fixed-room timers run automatically and have no participant owner controls.

## Camera, microphone, and effects

1. With the doctor prerequisites ready, create Optional and Required camera rooms. Camera policy must be explained before any permission prompt. Cancel the preview: tracks must stop and no media participant should have been published.
   In the compact room layout, verify People and Chat stay hidden until their icons are clicked, Copy invite link appears inside the People panel, and the toolbar sits above Full view. Leave room belongs at the top beside its leave icon, not inside Settings. Opening/closing People or Chat must not reconnect voice. Check the single mic/mic-off tooltip, keyboard focus, and reduced-motion behavior. Live audio must never display a native timeline/player. When autoplay is denied, the mic action must retry playback without adding a separate speaker button.
2. Start local preview. The other profile must not see it yet. Test allowed, denied, missing, disconnected, and busy camera/microphone cases. Use browser settings to restore permission and retry.
3. Select another camera, restart preview, and check the image before continuing. Test microphone locally: the meter should move, no speaker playback should occur, and the test must stop on cancel/continue. Device selections should persist without storing live tracks or media access tokens.
4. Join: microphone is muted. Unmute deliberately, verify audio in the other profile, then mute and confirm the track stops. Open device settings, select another microphone, confirm setup, and unmute again to use it.
   While speaking, check your microphone pulse and speaker-name chip; the other profile should identify the same speaker. Silence/muting must stop the pulse. Opening People should show matching microphone/speaking states. The level meter does not record or transcribe; background noises can also trigger a level-based activity indicator. The visible mic button mutes/unmutes while keeping room membership. Leave room releases voice and camera media.
5. Check blur and all three free backgrounds. Inspect processed output from the other profile. Test a slow/unsupported browser or blocked model download; a failed effect must stop camera rather than silently send the original background.
6. Free accounts cannot upload/use custom images. An entitled account can upload JPG/PNG/WebP within 5 MB/2048px, select it, and delete it. Check another account cannot read/delete the saved image. Check entitlement expiry, invalid types, oversize images, and the 20-image quota. These uploads require PHP GD.
7. Optional cameras can stay off. Required rooms allow 60 seconds to enable video, otherwise admission ends; receiving media is withheld until camera publication is confirmed. Turn off a Required camera and check grace/departure behavior.
8. Change Optional to Required as owner: confirmation explains the effect. Other participants get the deadline and a preview/leave choice. Change to Disabled: existing publication must stop at the server, not merely disappear from the grid. Microphone permission changes also reconnect muted. No device starts automatically after a policy change.
9. Check local camera status/self-preview and each remote person's camera/microphone state. Deny autoplay and use Enable room audio. Explicitly stopping/leaving must release physical device indicators.

## Grid, lifecycle, and recovery

1. Use controlled fixtures for more than sixteen participants in a test environment. On a sufficiently wide screen, verify two rows/eight columns per full page, including self in the grid, accessible next/previous controls, tablet/mobile columns, empty state, long names, and light/dark themes. Verify the controls remain outside the timer's scrolling region; narrow screens dock them at the viewport bottom.
2. Camera publishers appear first, while unrelated polls should not reorder peers. Hide other cameras: only your video subscriptions stop; your own camera, others' devices, and room audio remain unchanged. Page changes and background-tab visibility must stop off-screen video subscriptions. Verify using LiveKit subscription/network diagnostics.
3. Refresh each profile. Initial camera setup appears again before publication. Within one visit, turning the camera off/on reuses the approved device/effect instead of reopening setup. Explicit Camera settings can still reopen preview. Browser permission revocation may cause a native permission prompt. Check reconnect after brief network loss, media server restart, and worker restart; cameras never activate automatically after a full disconnect. An account opening media from another tab gets a useful conflict rather than silently taking over.

4. Open My background with two accounts and choose different scenes. Each account must keep its own selection; media and the shared timer must continue. Camera backgrounds are separate effects on the outgoing video. The old owner-only background endpoints remain covered by compatibility/security tests, but their former shared-scene UI is superseded.
4. Stop application heartbeat for more than 90 seconds. Check seat release, host succession, and readmission with a fresh media identity. Try returning after the seat has been claimed. Close the room as owner and verify stale links/media epochs cannot restore access.
5. Leave as owner with two other members, explicitly choose a successor, and verify the transfer. Test the successor leaving first and unexpected owner disappearance. Last departure removes an ordinary room but preserves a fixed room.
6. Expire the session and subscription independently. Session loss ends authorized access; paid subscription expiry blocks new hosting without charging invited guests. Check old media tokens, invalid epoch/session IDs, unverified accounts, non-members, and tampered/unsigned webhook requests.

## Load testing before increasing capacity

Start at the actual rollout of six distinct authenticated users. Exercise simultaneous last-seat joins against the real database engine and confirm only one succeeds. Measure Laravel request latency/CPU/DB locks, cache usage, SFU CPU/memory, network ingress/egress, reconnect behavior, timer skew, dropped video frames, client CPU, and bandwidth. Measure failure behavior too: worker outage, server outage, and delayed webhooks.

In an isolated environment, progress through 16, 50, 100, then 200 only when the previous stage meets agreed latency and resource budgets. Include all-camera, mostly-camera-off, audio-heavy, pagination, mobile/slow-network and separate-network/TURN cases. Use LiveKit's documented load-testing tools with room-scoped test credentials; synthetic media alone does not cover Laravel admission/authentication or browser rendering.

No live six-person load test, cross-network test, or 200-person test was performed in this environment. Keep the operational limit at six until representative testing justifies changing it.

## Deferred

Add Join room to Dashboard later. It was intentionally left outside this phase.

## Latest navigation and room UI checks

Automated: 22 Node tests passed, including solo/shared destination retention and explicit destination replacement. The full Laravel suite passed 154 tests with 1373 assertions; discovery/link previews were checked for all three camera policies with microphone both enabled and disabled. Production frontend compilation passed. These checks do not exercise React DOM navigation, fullscreen, live devices, or visual sizing.

Manual checks still required (no browser or screen was opened by the agent):

1. Start a Solo timer, visit Day, then return using both the corner timer and Focus Room navigation. Repeat in a shared room with another account. Verify the countdown and chat/voice remain connected. Explicit Leave room must go to Solo and stop shared devices. Sign out must tear down the retained session.
2. Navigate away with a view menu or settings drawer open. The other page must have no invisible focus trap, dialog, scroll lock, or fullscreen surface. Returning should preserve the session. Refresh the room and verify pre-join setup runs once for that new visit.
3. Check public cards and link previews: Camera required / Camera optional / No camera, plus Mic optional / No mic, must match server rules. Repeat after the owner changes policy.
4. In optional rooms, toggle camera off/on without repeatedly reopening setup. In required rooms, attempt to turn it off in both preview and the in-room toolbar: a notice should explain the requirement, and video must stay on. Mic preview uses on/off icons, never plays back or broadcasts, and releases capture when closed or when navigating away.
5. Check Full view, Cameras only, Timer only, music controls, fullscreen and exit via Escape. Menus and settings must remain usable in fullscreen. Timer only and other app pages must stop subscriptions to remote video, while room audio and outgoing media keep their chosen states.
6. Speak with each account. Speaking labels must stay directly below the timer without moving the toolbar or adding a scrollbar. Verify camera borders are gone, footer labels are compact, scene contrast is readable in light/dark themes, and controls stay outside timer scrolling on desktop and phones.
7. Change My background on account A. Account B must keep its own background. Change B's background too. Neither change may affect the shared timer, cameras, or the other member's scene. Camera background effects still appear in that person's outgoing tile.

The former local VITE_SESSION_REVIEW=true switch was changed to false so other pages can be reached for these navigation checks. It remains an ignored local environment setting.

### Camera preview refinement

The preview uses one Continue action in the header and a close icon. Continue uses the current camera state; it stays disabled without a camera in Required rooms. The old intro and bottom action row were removed. Upload controls and the background dropdown stay visible but disabled when the camera is off. A successful upload now selects and applies that image rather than only saving it. Confirm real effect application, continuation, and camera-off behavior with a device; these remain unverified by the agent. Check normal and short-height windows for a compact preview without modal scrolling. The shared room's music and view selector now use the normal room's outer bottom-left and bottom-right slots, outside the timer panel.

### Floating timer and camera-view follow-up

Automated: 22 frontend/launcher tests pass, including eight unique edge docks, nearest-position selection at release, out-of-bounds releases, and viewport shrink calculations. Targeted lint and production compilation pass. No browser was opened.

Manual: drag the mini timer with mouse and touch to all corners and edge centers, resize the window, cancel a drag, and use arrow keys on its handle. Click X, then Just hide: the session must continue, and returning through navigation must reach the same room. Revisit another page after returning to the room to see the widget again. Check camera rounding and the speaking ring with two real accounts, including muted/silent states and reduced motion. In Cameras only, verify top-right countdown disclosure, outside-click/Escape dismissal, and working mic/chat controls only while open. Test native fullscreen from Full view, Cameras only, Timer only, Solo Scene only and Scene + timer, preserving the selected view when exiting fullscreen. These visual, pointer-device, and live-media behaviors remain unverified by the agent.

### Top Tasks button and public camera rooms

Tasks at the top opens the personal room list in a side panel. The top Tasks button appears only in Study together. Solo keeps its existing Current chunk task panel. Existing shared-list options remain in room settings. Verify task edits, completion, saving, and closure with actual accounts; DOM interaction was not exercised by the agent.

The preview is wider and taller, and video uses contain sizing to show the full camera frame instead of cropping. Verify normal, short-height, and mobile windows without changing device permissions or losing the header action.

Public rooms: Study Lounge and Pomodoro Club are camera-optional; Quiet Corner, Deep Focus, and Reading Room are camera-free. Joining camera rooms still requires healthy media services. New backend tests cover the mix, free admission, service-unavailable rejection, and preserving occupied sessions/invite links during upgrades. Full Laravel suite: 154 passed, 1373 assertions. Targeted lint and frontend production build pass. The local database was checked and contains the intended two optional / three disabled policies. Live camera testing remains manual.

### Running-only floating timer controls

On a different app page, an idle or paused timer must not show the floating widget. Start it in the room and navigate away: it must appear. Pause must pause that same timer and remove the widget. X must open a small choice above the timer, or below it when docked too close to the top edge. Just hide must leave timing running; Stop and hide must reset/stop the current phase before hiding. An unsuccessful server action must leave the widget available and show an error. Outside click and Escape dismiss only the choice menu. Returning to Focus Room and leaving again restores a hidden running widget.

Check Solo, personal timers inside shared rooms, room-owner shared timers, read-only guests, and automatic fixed rooms. Guest/automatic shared controls remain disabled with an explanation; Just hide stays available. These changes do not grant guests room-wide control. Existing 22 frontend/launcher tests, targeted lint, and production build are the automated checks; live UI interaction remains unverified.
