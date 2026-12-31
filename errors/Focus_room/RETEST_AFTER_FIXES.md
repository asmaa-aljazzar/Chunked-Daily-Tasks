# Retest after the reported Focus Room fixes

Implementation is complete for the Focus-specific fixes below; browser/device behavior is not marked verified. Your original unchecked tests remain in Notion. Previously checked tests are history in Finished tests, not proof of this changed version.

## Background and sound
- [ ] Background/Sound headers fill the panel; gallery thumbnails change immediately.
- [ ] Direct photo/video links load; invalid and blocked links show an error without changing selection.
- [ ] Device audio chooser shows MP3/WAV files; file selection persists after refresh.
- [ ] Select multiple sound tiles, pause/resume, change volume, mute/unmute, collapse/expand controls.
- [ ] Provider playback continues when clicking outside, changing background, navigating, and leaving a shared room.
- [ ] YouTube/Spotify embeds display provider playlists when that provider permits them.

## Watch
- [ ] Free account can save one YouTube video; multiple videos and playlists are rejected.
- [ ] Paid account can add a queue/playlist within its configured allowance, advance automatically and use previous/next.
- [ ] Photo/color page background stays independent of Watch; timer is on the left and Videos queue control on the right.
- [ ] Two accounts follow owner play/pause/seek/playlist changes; guest controls cannot change room state.
- [ ] Free invited participant can follow the paid creator's queue; transfer ownership and check controls.
- [ ] Refresh restores queue; blocked video or autoplay failure remains recoverable with Play/another link.

## Timer
- [ ] Tab displays countdown/phase and Chunked favicon; timer stays accurate after changing tabs.
- [ ] Run 25-minute Focus for six minutes, change to 30: approximately 24 remain, still running.
- [ ] Edit a paused timer, reopen autosaved settings, verify auto-start is remembered.
- [ ] Goal limit reflects Day/current Chunk and breaks; invalid values do not save.
- [ ] Running Reset offers Keep progress or Restart; Restart starts a fresh phase.
- [ ] Reach the goal: celebration; an additional session glows gold. Check reduced motion.
- [ ] Hear start/phase-end cues and optional ticking; global mute/volume controls affect them.
- [ ] Reset today's own sessions with confirmation; earlier dates and other accounts stay unchanged.

## Tasks in Solo and Study together
- [ ] Follow time/manual chunk/Unassigned show the same real tasks as Day; vertical panel arrow is clear.
- [ ] More than six tasks scroll in one list; more than five steps scroll within a checklist.
- [ ] Complete/undo tasks and steps; incomplete steps block parent completion; Day updates correctly.
- [ ] Edit a task; drag tasks/steps and use handle arrow keys; refresh preserves order.
- [ ] Add a goal by name from the goal selector; long goal menus remain bounded where native browser support permits.
- [ ] Whitespace title shows an error; many create-form steps scroll within their area.
- [ ] Close a changed form using X/outside: Keep editing / Keep draft / Discard; refresh retains draft fields.
- [ ] Paid AI toggle makes suggestions only after opt-in; reflection-note checkbox defaults off and explains sharing with AI.
- [ ] In Study together select individual task titles to share; another account sees only those titles/completion states, read-only.
- [ ] Stop sharing: other account loses the list; personal descriptions and unselected tasks never appear.
- [ ] Owner-controlled room scratch tasks still work separately from Day tasks.

## Rooms and layout
- [ ] Six-uppercase-letter code and copy work; full browser invite URL still works.
- [ ] Signup from an invite preserves destination through email verification/login.
- [ ] Public list scrolls inside the panel; owner/default-room labels and loading/error/refresh states work.
- [ ] Creation-locked account sees current hosting plan choices; no fake checkout or payment is shown.
- [ ] Refresh a shared room: confirm re-entry, then preview if relevant; microphone stays muted.
- [ ] In no-camera rooms names occupy the scene area without cards; long lists remain bounded.
- [ ] Settings group Personal/Watch/Tasks/Room; checkbox items and keyboard navigation are clear.
- [ ] Private owner hears a new-person cue; existing members leaving and default public room joins do not trigger it.
- [ ] Dashboard header/navigation/cards remain visible; each pending count has a skeleton.

## Camera and connection regression checks
- [ ] Large left preview/settings right; Continue/X accessible on desktop and smaller/short windows.
- [ ] Optional camera off/on in the same visit works without Promise-cloning or false “another tab” errors.
- [ ] A genuinely different tab still cannot steal the same account's active media reservation.
- [ ] Self-camera three-dot settings work; centered You | Muted label, rounded videos and speech pulse remain correct.
- [ ] Required-camera notice offers Leave; Disabled policy actually stops publication.
- [ ] Test devices, denial, missing camera, effects/uploads and reconnects from the original unchecked checklist.

## Local full-room fixtures

In a second terminal, from `server`, run:

```powershell
php artisan study:fixtures YOUR_LOCAL_ACCOUNT_EMAIL
```

This creates two isolated test rooms with five/six and six/six occupants, prints their codes, and expires them in fifteen minutes. Synthetic users cannot log in with a known password. Existing rooms are not overwritten. The command refuses production. Use another signed-in account to preview/join: the full one is absent from discovery but its direct code previews as full; only one last-seat join may succeed.

To check service-unavailable behavior, use the procedure in `FOCUS_ROOM_ANSWERS.md`. Wear headphones when two browsers use the same computer. High-capacity media/load tests and sixteen-person camera pagination remain unverified: the actual rollout is six people, so these fixtures do not prove 200-person capacity.
