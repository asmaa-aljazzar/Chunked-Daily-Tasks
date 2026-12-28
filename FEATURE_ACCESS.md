# Chunked feature access

Updated 26 December 2026. This describes the implementation, not a pricing launch. Plan names are display labels; permissions use feature keys and active paid subscriptions.

| Feature | Free | Active paid plan | Authority |
| --- | --- | --- | --- |
| Join public/private study rooms | Yes, within capacity and policies | Yes | Laravel membership authorization |
| Create a room | No | `rooms.create` | Laravel `PlanEntitlements` |
| Creator participant allowance | Joining does not require buying the creator's plan | `rooms.max_participants`, capped by rollout | Laravel atomic room/member transaction |
| Current participant rollout | Six total, including owner | Six total, including owner | `focus_rooms.rollout_member_limit`; 200 is a future target, not a verified claim |
| Optional/required/disabled camera policies | Follow room policy | Owner chooses within configured capabilities | Laravel policy + SFU permissions/watchdog |
| Original camera image, blur, three prepared backgrounds | Yes, device/browser permitting | Yes | Local processing; media publication authorized by Laravel |
| Custom camera background | No | `camera.custom_backgrounds` | Laravel validates private image uploads and access |
| Personal Watch | One video | `watch.max_videos` (default 50, ceiling 50) | Laravel validates every saved queue |
| YouTube Watch playlists | No | `watch.playlists` | Laravel validates every saved queue |
| Follow Watch together | Yes, including the creator's paid queue | Yes | Membership; only owner controls shared playback |
| Host transfer and Watch | Free successor may control a room created by a paid user | Creator's current entitlement remains the allowance | Laravel resolves original creator, not invited participants |
| Personal background, sound and timer | Built-in choices and links | Built-in choices and links | Personal browser preferences; room timer separately authorized |
| Device page background/audio | Restricted by existing Premium UI | Available | Personal files stored in browser IndexedDB, not a public asset service |
| Real Day/chunk tasks in Focus Room | Yes | Yes | Existing task ownership APIs |
| Selectively share Day tasks | Yes; selected titles and completion states only | Yes | Explicit membership-protected sharing endpoint; others read-only |
| Shared room scratch list | Read-only for guests | Owner edits; guests do not need paid plans | Laravel room permission |
| AI task suggestions in Focus task form | Opt-in control unavailable | Opt-in toggle | Existing AI service/usage rules; suggestions remain advisory |
| Reflection text as AI context | No | Separate per-request checkbox, default off | Backend checks paid status; only own recent seven-day notes, five entries, 1,500 characters each |
| Existing AI tools elsewhere | Active free-plan daily allowance, fallback 5 | Active paid-plan daily allowance, fallback 50 | `features.ai.daily_requests` in Admin; atomic usage reservation in `AiUsageService` |
| Camera decorations/store | Backlog | Undecided | No purchase, wallet, or decoration ownership implemented |
| Stripe checkout | Plan comparison | Checkout/portal code with signed webhooks | See `docs/billing-setup.md`; live provider payments remain unverified |

## Admin controls and boundaries

The existing plan editor manages room hosting, participant limits, custom camera backgrounds, and now Watch playlist/queue limits. Feature checks do not compare plan names with “Premium” or “Pro”. Only active paid plans contribute paid entitlements. The global six-person rollout still limits every plan until higher capacities have been tested.

Legacy personal upload and task-form UI still use the existing `is_premium` flag. AI quotas are now configurable in the plan editor; existing theme access controls remain. Decoration purchases and further theme collection controls remain backlog. See `docs/billing-setup.md` for the implemented checkout/webhook flow and its unverified deployment requirements. They are not represented as working payments or fully configurable quotas.

Watch uses the requested user's YouTube links via the official embedded player; external providers may deny embedding or autoplay. No third-party recordings have been downloaded. New timer and join cues are short original Web Audio interface tones.

## Styling and learning notes

React JSX, Redux and Laravel remain in place. New panels, task controls and Watch tools primarily use Tailwind and existing theme variables. CSS remains for fullscreen layout, video clipping, canvas/media behavior, keyframes, responsive room grids, and native select pseudo-elements where it is clearer than repeated utility strings. No new UI framework was added.

See `docs/study-together-learning-notes.md` for SFU/WebRTC, local preview, media authorization and what to learn for the presentation. Detailed user questions are answered in `errors/Focus_room/FOCUS_ROOM_ANSWERS.md`.

Landing, password recovery, and current admin tools: [docs/landing-auth-admin.md](docs/landing-auth-admin.md).
