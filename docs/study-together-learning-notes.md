# Study together: learning notes

These notes explain concepts introduced during this work. They are for studying after implementation, not automatic additions to your CV. Your supplied resume already covers React, Laravel, REST, JWT authentication, asynchronous JavaScript, and databases.

## Architecture and reuse

The root `package.json` now acts as a command menu. `npm run dev` supervises frontend, API, queue worker, and prepared local media processes; `npm run build` produces frontend/media assets and prepares PHP autoloading/views. These are different tasks: building does not keep servers running. The launcher uses Node's built-in child-process API, checks occupied ports, and stops only its own process trees on Ctrl+C or a service failure. No additional orchestrator package or global CLI installation is needed. Dependency installation remains an explicit setup operation.

The existing JSX, Redux authentication, Tailwind theme variables, shared Modal, timer settings, task lists, and Laravel timer/history logic are reused. Room setup and optional settings use the same side-panel pattern as sound settings. Camera previews and consequential confirmations use focused modals.

| Part | Responsibility | Main implementation |
| --- | --- | --- |
| React/browser | Device permission, local preview, effects, rendering, selective subscriptions | `client/src/features/focus/media/` |
| Laravel | Admission, capacity, ownership, policies, entitlements, timer and chat | `StudyRoomController`, `RoomMemberships` |
| Database | Membership leases, messages, private backgrounds, room metadata | Two study-room migrations |
| LiveKit SFU | WebRTC microphone/video transport | Free self-hosted server, `LiveKitTransport` |
| Policy worker | Reconcile actual media with authorized membership and camera rules | `php artisan study:media-watch` |

Laravel does not forward each video frame. Media does not go through OpenRouter or Gemini. No paid media provider, API subscription, recording, or cloud account was created.

## 1. WebRTC, SFU, tracks, STUN, TURN

WebRTC transports live audio/video in browsers. A track is one source, such as a microphone or camera. An SFU (Selective Forwarding Unit) receives a publisher's media and forwards selected tracks to subscribers. This avoids a full outgoing connection mesh between every pair of people.

STUN helps discover network addresses. TURN relays media when network/firewall conditions prevent a usable route. Localhost success does not establish that people on different networks can connect.

The old `useRoomVoice.js` remains a six-person voice-only fallback when the optional SFU is unavailable. It now starts muted. When SFU media is ready, the room uses the new media transport instead of running two voice systems at once. Camera rooms require the SFU and healthy policy worker; they do not fall back to a camera mesh.

The voice fallback's signaling queue retries failed offers/answers in order and batches ICE candidates into fewer API calls. Signaling delivery runs independently from application heartbeats. Per-peer operations are serialized; early ICE waits for the remote description, unusable candidates do not prevent answering, and ICE restart offers can recover a failed route. A retry is not a guarantee that a firewall or browser network rule permits media. The user must still validate real sound between browsers.

Live speaker indicators are separate from recording. The voice fallback analyses existing local/remote tracks with Web Audio's AnalyserNode: RMS estimates signal level, a small threshold detects activity, and a short hold avoids flicker between words. It never connects the local microphone to the speakers or creates a recording. SFU rooms use LiveKit active-speaker events. Names come from authenticated room membership and server-bound voice identities, rather than untrusted track labels. This is an audio-level indicator, not transcription or reliable identification of speech versus every possible background noise.

The room toolbar sits above Full view. People opens a separate member panel, Copy invite link is inside the People panel, and Chat opens its own panel. One mic/mic-off button controls microphone mute; separate Leave voice and speaker buttons were removed. Speaker names and mic pulses appear only with detected activity. Leave room is a visible top action in the former Study together position; it is separate from Leave voice and is no longer hidden in Settings. Native audio-player controls are replaced by hidden live playback and audio playback unlocked through the mic button when browser autoplay is blocked.

Initial capacity is **6**, limited further by the creator's entitlement. The product ceiling is **200**, a future target that has not been load-tested. The grid's ability to paginate a 200-person fixture is not a 200-camera capacity result.

## 2. Preview, publication, subscription

- Preview: my camera is visible locally. No track is published yet.
- Publish: my approved track is sent to the room.
- Subscribe: my browser receives someone else's published media.

Camera permission from the browser does not itself authorize publishing. Pre-join preview is separate from room admission and SFU connection. Microphone testing is local, without speaker playback, and its tracks stop when testing ends. Room microphones remain muted until an explicit Unmute action.

Other cameras can be hidden locally. This unsubscribes video without switching off anyone else's device. Only the current page's remote videos are subscribed; room audio remains independent. Background tabs also drop remote video subscriptions.

The wide layout has eight columns and at most sixteen participants per page, including your own camera in the same grid. The timer scrolls independently in the right sidebar; its controls are outside that scroll area and remain reachable. Narrow screens use fewer columns. Camera publishers come first, then join time and ID keep ordering stable across polls.

## 3. Authoritative timer and attendance

Laravel owns phase and scheduled end time. The client estimates remaining time from server time, then corrects on each API response. Catch-up uses scheduled phase ends, avoiding drift from setting each transition to the time someone finally polls.

Application polling stays at 2.5 seconds. Media uses LiveKit events. This deliberately preserves the existing attendance heartbeat and focus-history rules. Replacing polling with WebSockets is a separate optimization; neither current polling nor local tests establishes readiness for 200 people.

## 4. Atomic admission and membership leases

Joining locks the room row inside a database transaction, checks active membership, then admits one participant. A unique room/user key prevents duplicate seats. MySQL admission checks use the same lock; SQLite tests exercise behavior but do not simulate real concurrent database contention.

Memberships now have their own table. A 90-second application heartbeat lease gives reloads and short interruptions time to recover. Timed-out seats can be reclaimed. Returning users get a new media identity when readmitted, so stale media credentials do not identify their new session.

The old JSON member list remains a compatibility mirror for reused timer/task helpers; it is not the admission authority. This avoids rewriting unrelated features during this phase.

A local MySQL migration exposed strict timestamp default behavior that SQLite did not catch. Required membership dates use DATETIME. Migration guards allow the initial run to resume after MySQL has already committed an earlier DDL statement. This is a concrete reason to test migrations against the actual database engine.

## 5. Ownership and fixed public rooms

The five system-owned rooms are Quiet Corner, Deep Focus, Reading Room, Study Lounge, and Pomodoro Club. Their invite links persist when empty; they do not expire. They remain discoverable when empty and are omitted when full. First admission into an empty fixed room starts a shared 25/5 timer. Study Lounge and Pomodoro Club have optional cameras; Quiet Corner, Deep Focus, and Reading Room have cameras disabled. Fixed rooms have no participant owner; joining does not confer settings or closure powers.

Created rooms expire after 12 hours. Public discovery lists up to ten available rooms: available fixed rooms first, then a fresh sample of other public rooms active in the last five minutes. Private, expired, full, and inactive non-fixed rooms are excluded. Previewing does not reserve a seat or renew activity; joining rechecks access and capacity.

A departing owner can choose a present successor. Without an explicit transfer, the longest-present active participant becomes owner, with ID as a tie-breaker. A heartbeat timeout also triggers that rule. Last explicit departure deletes an ordinary room; fixed rooms persist. Closing an ordinary room requires the current owner and a confirmation in the UI.

## 6. Entitlements rather than plan names

| Entitlement | Meaning |
| --- | --- |
| `rooms.create` | May create rooms |
| `rooms.max_participants` | Creator's participant allowance |
| `camera.custom_backgrounds` | May upload/use saved custom backgrounds |

Plan features are centrally managed by Admin and enforced in Laravel. Renaming Premium or Pro does not change access. The effective capacity is the minimum of creator allowance, operational rollout limit, and 200. Guests do not need the creator's subscription. Joining the five fixed rooms is free for verified accounts.

Existing rooms continue if the creator's subscription expires; increasing capacity requires an active allowance. Custom uploads and retrieval of custom images require the custom-background entitlement. Saved-image deletion stays available to the owner.

## 7. Authentication, authorization, short media tokens

LiveKit's Twirp API expects an object-shaped JSON request, including `{}` for a request without fields. PHP normally encodes an empty array as `[]`; the transport now explicitly encodes an object before sending it. This was verified against the running local server, not just an HTTP mock. PHPUnit forces media off by default, while media contract tests explicitly opt in to mocked requests, so date-travel tests cannot send simulated timestamps to the real development SFU.

Authentication identifies an account. Authorization determines its permissions in a specific room. Browser device permission is a third independent decision.

Laravel issues short room-scoped media JWTs through the established `firebase/php-jwt` library. Tokens do not grant room administration or data publication; allowed sources are explicitly camera/microphone. The key stays server-side. Room membership and media connection are separate records. A session reservation prevents the same account casually displacing its media connection from another tab.

LiveKit webhooks verify the signed body hash and issuer before media state changes. The worker checks actual SFU participants/tracks, removes unauthorized participants and obsolete rooms, and corrects permissions. New camera joins require a recent worker heartbeat. Stop both the SFU and worker when local testing is over.

## 8. Camera policy and revocation

Optional: cameras start off until a preview is explicitly approved. Required: members have 60 seconds to publish a camera or leave; the server enforces the deadline. Receiving media in a Required room is withheld until a camera is published. Disabled: camera publication is excluded from grants.

Changing camera policy, microphone availability, or capacity rotates the SFU room identifier and deletes the previous media room. The client stops current local tracks and reconnects muted, with camera off. Participants explicitly turn their camera on again. During the same page visit, the camera button reuses the settings approved in initial setup without reopening a preview; first entry and refresh still show setup. Explicit Camera settings opens the preview when requested. No owner can activate another participant's device. Chat/visibility changes do not unnecessarily restart media. Timer settings cannot change camera policy through an alternate route.

The supplied SFU configuration disables automatic room creation and remote unmuting. This matters: deleting an old room must not let an old join token recreate it. Do not replace this config with bare development defaults on a deployment.

Enforcement involves API calls, the worker loop, and application polling, so transitions have propagation delay. This is not an assertion of instantaneous disconnection under all network failures.

## 9. Effects and private image uploads

Background processing runs on local video before publication through LiveKit's track processors. Blur and three original generated color scenes (Sage studio, Warm sand, Quiet dusk) are free. Custom uploads require an entitlement. Images are checked for type, dimensions, and size, re-encoded to remove metadata, stored privately, and served only to the authorized owner. Upload quota is serialized per user.

Browser/device support varies. The first effect use downloads the processor's model/WASM assets; no camera frames are uploaded for that processing. The SDK source is bundled locally, not imported from a runtime CDN. If an effect fails, the camera stops rather than silently publishing the original background. Unsupported browsers can keep their camera off in Optional rooms or explicitly choose the original camera image. Effects need actual device testing before claiming quality/performance.

Device IDs are remembered locally; live tracks and media JWTs are not stored in localStorage. Cancelling previews, disabling devices, policy changes, and leaving stop the relevant tracks. Opening device setup mutes a live SFU microphone; Unmute uses the selected microphone afterward.

## Implementation status versus verification

- Implemented: room entry, entitlements/Admin controls, normalized membership, five fixed public rooms, ownership/reconnect rules, server media access, policy worker, preview, camera grid, selective subscriptions, device controls, effects/custom-image interfaces, setup/doctor scripts.
- Verified: see `study-together-testing.md` for exact commands and results.
- Initial installation was blocked by the agent's network restrictions; the user's local setup has since provided the JWT/SDK dependencies and LiveKit executable. The root media/frontend/backend build and actual JWT signing test now pass. Live camera/audio behavior is still unverified by the agent; the earlier doctor also reported missing PHP GD for custom images.
- Unverified: browser rendering/permissions, actual two-user sound/video, effect model loading/quality, WebRTC over different networks, production hardening, and load capacity including 200 people.
- Backlog: Join room on Dashboard, intentionally not implemented in this phase.

Study next: explain why an SFU differs from WebRTC, why Laravel owns capacity but not video frames, why hiding differs from unpublishing, how row locks prevent overbooking, how a lease differs from a WebSocket connection, and what a test actually proves before mentioning a feature in an interview.

## Official references

- https://docs.livekit.io/transport/self-hosting/local/
- https://docs.livekit.io/transport/media/subscribe/
- https://docs.livekit.io/reference/other/roomservice-api/
- https://docs.livekit.io/intro/basics/rooms-participants-tracks/webhooks-events/
- https://github.com/livekit/livekit/blob/master/config-sample.yaml
- https://github.com/livekit/track-processors-js/blob/main/processor-docs/video-processors.md
- https://github.com/firebase/php-jwt

## Personal scenes versus camera effects

The page background now belongs to each viewer. Every member can open **My background** and reuse the existing Solo presets, links, and permitted local files. Selection uses the existing per-user browser media storage. It is never sent as a room-setting mutation, so changing your scene does not affect other people or reconnect media. This supersedes the earlier owner-shared scene behavior. The older owner-authorized scene endpoints and their security tests remain for compatibility; the current room UI does not use them.

A camera effect is different: it changes the frames you publish, so other participants see that effect in your camera tile. Personal music and personal timer settings remain separate choices.

## Keeping sessions alive across app pages

React normally unmounts a route component when you navigate away. Unmounting cleans up its effects: our old room component stopped tracks, disconnected media, and stopped membership heartbeats. A saved timer value by itself cannot preserve a live room connection.

`PersistentFocusSession` now owns a single Focus Room surface inside the authenticated user layout. Navigating within the app hides that surface rather than destroying it. Its timer, heartbeat, and explicitly enabled microphone/camera continue until you leave the room, close the page, or sign out. A corner countdown links back to that exact room. The main Focus Room navigation uses the same destination. An explicit Leave room action replaces the shared session with Solo. A full document refresh still creates a new media visit and requires the existing camera setup; this is not a background service or cross-tab session system.

The hidden surface is inert, its dialogs/menus are suppressed, and incoming off-screen camera subscriptions stop. Outgoing devices and room audio keep the user's chosen states; navigating away does not secretly disable a required camera or end membership. React context shares workspace callbacks with the retained session without adding a second timer controller. The corner countdown reports the session's displayed time rather than calculating a separate timer.

A portal renders UI elsewhere in the DOM while preserving React context. Speaking indicators use a portal into a fixed-height area directly below the timer, so speaking no longer changes toolbar height. Dialogs and dropdowns portal into the active fullscreen element when needed, because content outside that element is otherwise hidden by the browser.

Room directory summaries now include the server's microphone policy. Camera and mic tags describe room rules, not whether a particular person's device is currently on. Required-camera toggles show a notification; backend enforcement remains authoritative even if a client bypasses the UI.

GD was installed but disabled in this local PHP environment. The root launcher now creates an ignored project PHP scan file and passes PHP_INI_SCAN_DIR to its PHP processes. Laravel's dev-server passthrough list preserves that variable for the actual HTTP child process. This enables image processing without editing the global php.ini or disabling file validation. The already-running dev command needs one restart to inherit this environment. Root doctor and server tests use the same local extension configuration.

## Floating timer, snapping, and activity styling

The floating timer has its own presentation state, separate from the timer engine. It appears only while the displayed timer is running. X opens a small choice: Just hide keeps it running; Stop and hide resets the current phase and hides the widget. Pause uses the active timer controller and removes the widget once paused. Shared timer controls retain host permissions; read-only members can hide it or choose their own timer in the room. It becomes available again after returning to Focus Room and leaving for another app page.

Pointer capture keeps drag events attached to the handle even when the pointer leaves its bounds. Mouse, touch, and pen use the same Pointer Events handlers. On release, the timer chooses the nearest of eight permitted viewport positions: four corners and four edge centers. Positions use the viewport minus the widget dimensions; ResizeObserver and window resize measurements keep the docked timer in bounds when sizes change. Cancellation restores the previous dock. Keyboard arrow keys provide an alternative to dragging. This uses browser APIs and a small pure geometry helper, with no drag library.

Camera tile pulses use existing SFU active-speaker identities, gated by microphone state. They are CSS opacity animations on an inset ring and do not change tile size or restart video. Reduced-motion users get a steady indicator. Rounded clipping is applied to the tile and video to prevent square video corners during compositing.

Cameras only keeps the existing media controller mounted, but hides timer and room controls inside a top-right disclosure until the countdown is clicked. Hiding controls does not disconnect microphones. Fullscreen is independent of the selected view, and Escape can exit native fullscreen without switching the chosen view.

Fixed camera policies now live in `config/focus_rooms.php`. Provisioning creates new rooms with those policies and upgrades older fixed rooms only when their current membership lease is empty. The update locks the room row, preserves its invite link and timer, rotates the media epoch, and clears stale media/signaling state. The existing media worker deletes orphaned epochs. This avoids a directory refresh interrupting someone else's ongoing session.
# Focus fixes: what to study afterwards

## Why a Promise caused the camera error

The media SDK's camera `getDeviceId()` is asynchronous. Saving its return value without `await` stored a Promise rather than a device ID string. The browser cannot clone that Promise into its media worker. `devicePreference.js` now resolves it and rejects old invalid stored values. A media reservation UUID belongs to this mounted tab, so reconnects reuse it; another tab still has a different UUID and cannot steal an active session.

## Tasks, sharing and drafts

`FocusDayTasks.jsx` reuses Redux's Day task APIs in Solo and Study together. A shared Day list stores a selection of owned IDs; Laravel queries only that member's current-day tasks and returns selected titles/completion flags. It does not copy descriptions or let guests update another member's tasks. Room scratch tasks remain separate.

Task forms store draft fields in sessionStorage under user/form-specific keys. This survives refresh within the browser session, while “Keep draft” does not create a database task. Private mode, disabled storage or clearing browser data can remove local drafts. A reusable side panel keeps the room visible while editing.

## Media and Watch

Page backgrounds, camera effects, ambient sound and Watch are different responsibilities. Personal file backgrounds/audio stay in IndexedDB; camera-effect images use private authorized Laravel storage; the SFU carries processed live frames. A persistent audio engine survives switching between Solo and shared rooms. Closing a provider's visual player does not pause its audio.

Watch is an embedded YouTube tool using user-entered links. Laravel stores a queue and playback snapshot. The owner can update play/pause/position/playlist index; members poll room state and reconcile drift. This is approximate synchronization, subject to polling/network/autoplay/provider restrictions, not a frame-accurate video-conferencing broadcast. Watch does not stream protected video through Laravel or the SFU. Paid queue/playlist limits are server-enforced; free invited participants can follow the original creator's room allowance.

## Timers and interface sounds

A running timer uses an end timestamp rather than assuming one render equals one second. Editing duration subtracts already elapsed time from the new total. `timerMath.js` contains the pure calculations. Timer settings autosave after a short delay. Today's reset deletes only the signed-in user's own current-day history.

Short notification sounds are original Web Audio oscillator envelopes, not recordings. Start/end cues, optional ticking and the private-owner join cue respect existing sound settings. Browser autoplay restrictions still require a user gesture on some devices.

## AI privacy and remaining provider work

Task advice already used sampled task completions, focus sessions and explicit energy check-ins. It now includes bounded active-habit context. Reflection **text** is excluded unless the paid user separately checks the current request's consent box; it is not a general journal-reading permission. That checkbox resets when the form remounts. Inputs are untrusted data and model output is validated; advice never moves a task automatically.

The inspected task-suggestion service still uses the existing Gemini client/config. This Focus error batch did not migrate all AI tools to OpenRouter. A provider migration must preserve usage accounting, schema validation and privacy boundaries; no paid API requests were made during these tests.

