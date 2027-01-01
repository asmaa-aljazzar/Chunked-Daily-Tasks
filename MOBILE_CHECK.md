# Chunked mobile QA and UI/UX audit

## Test scope

The local Laravel API was started and an existing regular-user test session was used to inspect the real signed-in app. Browser viewport checks covered **320 × 640**, **360 × 740**, **390 × 844**, and **640 × 320 landscape** CSS pixels. I inspected the public landing, beta access, Contact, sign-in, Overview, Day, overdue tasks, day rhythms, Habits, Goals (active, completed, archived), Reflections, Insights, Focus Room, Study together room list, Settings, special collections, Profile, Pet settings, Support, Privacy, and Terms. I opened and dismissed the Day task and overdue dialogs without saving data. I checked the scroll position and scrollable element on pages where reachability was in doubt.

This is a **browser viewport audit**, not a physical iPhone/Android touch test. The on-screen keyboard, browser chrome resizing, RTL, 200% text zoom, payment/camera/microphone flows, and admin-only pages were not verified. Do not call the entire mobile product signed off on the strength of this check. The earlier `CODEX_CHECK.md` mobile claim used a synthetic account and width checks; it did not establish real touch scrolling or complete usability.

## Confirmed defects

| ID | Priority | Area | Reproduction and observed result | Recommended fix |
| --- | --- | --- | --- | --- |
| M01 | **P1** | Reflections scrolling | At **320 × 640 and 390 × 844**, open `/reflections` with an empty draft and scroll downward over the notebook paper. The notebook has no overflow to scroll, but the outer page also stays at `scrollTop = 0`. At 320px, scrolling in the thin outer margin advances the page by 640px; at 390px, scrolling at the right margin advances it to the footer. The notebook occupies almost the entire touchable page, so the page appears **not to scroll**. `client/src/pages/user/reflections.css:638-643` gives the paper `overflow: auto` and `overscroll-behavior-y: contain` even when it has no scrollable content. | Let scrolling chain to `.main-canvas` when the paper cannot scroll. Test short and long writing, wheel and actual touch, with the keyboard open. Keep page actions reachable from a normal swipe on the notebook. |
| M02 | **P1** | Navigation / scroll position | A route change can retain the previous `.main-canvas` position. After scrolling Settings down and opening **My profile** from the account menu at 320px, Profile opened around `scrollTop = 1063`, in its decoration collection instead of at its heading. After moving from Reflections to Insights, Insights was near its footer (`scrollTop ≈ 4347`). In **640 × 320 landscape**, Focus Room opened with its heading above the viewport; scrolling upward revealed it. A direct route load began at the top, so this is a client-side navigation problem. `client/src/layouts/user/UserLayout.jsx:369` keeps the same scroll container across routes. | Reset the main content scroll on forward route navigation while preserving deliberate back/forward restoration and in-page anchor behavior. Test menu, account menu, footer links, and browser history. |
| M03 | **P2** | Completed/archived Goals | At 360px, `/goals/completed` renders a **650px minimum-width table inside a 312px scroll area**. Only Goal and part of Linked tasks are initially visible. A horizontal scroll reveals the date and actions, but **Restore** and **Delete** break across letters inside narrow buttons (`Resto/re`, `Delet/e`). The same table component serves Archived. See `client/src/features/goals/GoalHistory.jsx:18`. | Use stacked mobile goal cards or a compact row with visible actions. Keep action labels on one line, and avoid requiring an undiscoverable sideways scroll to restore a goal. |
| M04 | **P2** | Public landing/Contact header | At 320px, the landing header is **183px tall in a 640px viewport**; at 390px it is **139px tall**. Logo, theme/language/sign-in, Create account, and section links wrap into multiple rows, pushing the hero down. Contact uses the same crowded header. See `client/src/pages/public/PublicFrame.jsx:18-20` and `client/src/pages/public/public.css:81`. The beta page already shows a more compact mobile menu. | Use a compact header/menu pattern for the landing and Contact pages, retaining a visible primary account action. |
| M05 | **P2** | Public navigation hit targets | Rendered hit rectangles for **How it works, Your space, Questions, and Sign in** are only **16px high** at 320px and 390px. The language control is 29px high, Create account 36px, and the theme control 40px. This is too tight for reliable finger input. | Enlarge the actual clickable regions with padding and spacing; aim for approximately 44px high where practical. |
| M06 | **P2** | Sign-in panel | At **320 × 640**, the green sign-in introduction panel has a **192px client height but 216px of content**. Its **Request beta access** link extends below the panel bottom by about **8px** and is visibly cut by `overflow: hidden`. See `client/src/layouts/auth/AuthLayout.css:70,212-252`. The Sign in submit button is below the first viewport but can be reached by page scrolling. | Allow the panel to grow for narrow/large-text layouts, or reduce its contents without clipping the link. Retest registration mode and text zoom. |
| M07 | **P2** | Appearance with transparent cards/decorations | With the test account's **New Year fireworks** decoration, dark mode, and **40% card transparency**, decorative shapes and large “2027” text show through/over text and cards on Day, Goals, Settings, and Insights. Headings, small labels, and task metadata become harder to scan. This is a supported appearance combination, not an isolated loading state. `client/src/layouts/user/UserLayout.jsx:369-373` combines card opacity with workspace decoration layers. | Enforce a readable minimum surface opacity or a text backing layer when decorations are active; keep animated decoration out of text/control areas. Check contrast across supported themes and decoration settings. |
| M08 | **P3** | Settings controls | At 320px, the Card transparency **Reset** button is about **46px wide** and wraps the four-letter label into two lines, splitting the word. Settings section navigation is 256px wide with 949px of tabs; horizontal scrolling works, but only the first tab and a cut-off next label are visible initially. | Give Reset enough width and keep its label together. Add a clearer cue that settings tabs continue horizontally, or provide a mobile section list. |
| M09 | **P3** | Dense mobile content | At 320px, Day task names and linked goal metadata truncate to fragments such as `Review Git…` and `Goal: Cr…`; the Habits monthly tracker fits roughly four day cells beside narrow habit names and requires internal horizontal scrolling. The latter scroll container is **256px wide with 1178px of content**. These controls work, but the information density makes touch review slow. | Prefer a compact task detail row with readable titles and a weekly default or stronger horizontal-scroll cue for the tracker. Preserve vertical page scrolling over the tracker. |
| M10 | **P3** | Profile details | At 320px, the profile email value wraps in the middle of the address inside the Personal details card. The value is technically visible but difficult to copy or verify. | Put long values on their own line or allow deliberate break points without squeezing the label/value columns. |

## Scrolling and interaction results

- **Worked in this browser:** public landing and Contact document scrolling; Day main content scrolling (at 320px it moved from `0` to `1280`); Habits vertical page scrolling over the tracker; Goals, Overview, Insights, Settings, Profile, Pet settings, Support and legal page content rendering inside a scrollable `.main-canvas`; Study together public room list scrolling within its panel. The public room list loaded five room cards in this session. The mobile navigation drawer exposed all primary routes and its account menu was reachable.
- **Worked at 360px:** the Add task dialog kept its submit action visible while its form content could scroll; the overdue dialog and full overdue list were reachable. No task, room, habit, goal, reflection, or setting was saved or changed.
- **Failed:** Reflections scrolling over the notebook (M01), route entry at the wrong scroll position (M02), and mobile Goal history action presentation (M03).
- **Not established:** real finger gesture behavior, mobile virtual keyboard layout, iOS Safari and Android Chrome behavior, RTL, zoom, camera/microphone, and admin pages. Browser viewport emulation cannot prove these.

## Route coverage and next sign-off checks

| Area | Browser result | Remaining mobile check |
| --- | --- | --- |
| Public landing, beta, Contact, sign-in | Loaded at phone width; public pages scrolled; header and sign-in clipping issues above. | Test registration and password recovery while signed out, form validation, keyboard, RTL, zoom. |
| Overview, Day, overdue, rhythms | Loaded with real account data. Day main scroll and add-task/overdue dialogs checked. | Touch dragging, full task forms with keyboard, short-height dialogs. |
| Habits, Goals, Insights | Loaded with real data. Habit grid vertical page scroll and Goal history sideways scroll checked. | Touch horizontal tracker/table scrolling, all chart interactions, filters and dialogs. |
| Reflections | Loaded at 320px and 390px; scroll trap confirmed. | Fix M01, then retest long writing, saved days, menus, page turns, keyboard. |
| Focus Room / Study together | Timer and controls visible at 320px; room list loaded and scrolled. Short landscape exposed route scroll restoration problem. | Camera/microphone permission, active room, participant grid, music/video panels, actual phone landscape. |
| Settings, Profile, Pet settings, Support, Privacy, Terms | Routes loaded at narrow width; settings/profile visual issues above. | Every gallery/popover with touch, text zoom, keyboard, alternate themes and decoration states. |
| Admin | Not tested with this regular account. | Use a disposable admin account to check admin mobile pages without exposing real private records. |

**Status: mobile sign-off failed.** M01 and M02 affect basic page reachability. The remaining defects need correction, followed by a real-device pass before calling the whole mobile version tested.

## Follow-up QA — January 1, 2027

The backend and signed-in Chrome session were restored, resolving M04 for the local user account. Retested the existing account through Chrome responsive mode, not through a physical phone. No tasks, habits, reflections, purchases, or room memberships were created or changed; temporarily switched appearance and language for inspection, then restored the original Gothic/dark/English settings, Testing On, Overview and normal browser view.

### Fixed and verified
- M01/M02/M03: compact public mobile header and accessible menu, visible account CTA, 44px hit targets and tighter hero spacing. Isolated unsigned Chrome touch checks: 320x640, 360x740, 390x844, 430x932, 740x360. All five measured a 64px header, 44px account/menu targets, no page-wide overflow, and all six open-menu targets measured 44px. Arabic switching, light/dark switching and closing the menu by selecting a section worked.
- Actual Day at 320x640: a cramped date header, large blank chunk rail, cropped task titles, cropped habit labels, and tiny controls were identified. The date controls now use their own row, chunk rail is content-sized instead of reserving empty rows, task titles have a separate action row, habit labels wrap, and common controls have larger touch targets. Visually confirmed that full task titles are readable, the rail gap is removed, and Add Task opens with title focus and sticky submit action. Closed without saving.
- Actual Goals: navigation inherited previous page scroll position, opening mid-list. Reset the persistent canvas on pathname changes (not same-page filters/dates). Verified Goals opens from top and filter panel opens/closes. Footer links have larger touch regions.
- Actual Habits: swiped the tracker horizontally, then scrolled vertically to subsequent rows; both directions reachable.
- Actual Reflections: on a narrow phone, nested paper scrolling now hands off to the main canvas at its boundary. Scrolled from paper to footer and made toolbar/calendar controls more touch-friendly. Did not enter or save journal content.
- Actual Premium Insights: metrics loaded and scrolled; changed period filter to equal columns at narrow widths.
- Actual Focus Room: its absolute header covered Sprout at 320px. In-flow narrow header now leaves pet and timer visible; both timer and media controls reachable by scrolling. At 740x360, the music bar overlapped Full View; stacked controls and verified separation. Opened Study Together and browsed available rooms without joining, starting timer, or granting camera/mic access.
- Actual Arabic light mode Settings: horizontal section labels were partly hidden and difficult to discover. Replaced phone-only strip with existing themed Select menu (desktop sidebar preserved). Selected Special Collections successfully. Collection preview actions previously required scroll to reach both/theme/decoration; moved actions to sticky modal footer and verified all four buttons visible at 320px. Profile and pet wardrobe rendered and scrolled in Arabic/light mode.
- Actual Overview: inspected populated cards/charts at 320x640, 390x844, 430x932 and 740x360. Returned to Overview from another page and verified scroll reset.

### Coverage and limitations
- Isolated fixture route sweep (320x640 English, 390x844 Arabic dark, 740x360 Arabic landscape) rendered Day, Goals, Reflections, Insights, Settings, Special Collections, Profile, Pet Settings and Focus Room without page-wide overflow or runtime errors; scrollable routes were able to reach their canvas boundaries. Fixture Overview had an incomplete mock API response and Habits did not settle; actual signed-in checks above were used instead rather than claiming mocked success.
- Public Contact, login, beta request (registration routes redirect there during invite-only mode), and forgotten password rendered in the isolated audit. Clicked no real submit, checkout, or password reset. Physical iOS/Android, real soft keyboard, 200% text zoom, active shared-room camera/voice, live payments and authenticated admin mobile flows still need device/test-account coverage.
- No release or deployment was made for this QA batch; edits are local only.


## Second follow-up — January 1, 2027, 12:09 Amman

The initial follow-up listed some public findings using earlier numbering. The expanded report's current IDs are reconciled below. Changes remain local and no deployment was performed.

| ID | Result |
| --- | --- |
| M01 | Fixed notebook scroll chaining; previously verified with a real account in responsive Chrome. |
| M02 | Fixed forward route scroll reset; prior signed-in route checks passed. Browser history restoration remains a separate real-device check. |
| M03 | Completed/Archived Goals now use stacked cards below desktop width, with 44px Restore/Delete controls and no letter wrapping. Verified populated fixture at 320px English, 390px Arabic, 740px landscape; desktop table remains intact. |
| M04–M05 | Compact public navigation and 44px touch targets; unsigned responsive checks previously passed at 320–430px and landscape. |
| M06 | Auth panel now uses natural height below 688px, no clipping; only active form contributes height and input/CTA hit targets are 44px. Fixture login link fits at 320px and 390px. Registration flow, keyboard and physical-device tests remain pending. |
| M07 | Mobile decoration effects are behind content and softened; on decorated pages card fills keep a readable minimum of 82% opacity without changing saved transparency or desktop rendering. Tested 60% saved opacity, New Year effects, English/light and Arabic/dark; rendered alpha 0.82 on phones and 0.60 on desktop. |
| M08 | Reset fits in a responsive slider grid at 320/390px; label remains unbroken and button measured 44px. Mobile section dropdown remains. |
| M09 | Day title fix already tested. Habit label column is now 15–17rem on desktops including touch-capable desktops; compact 9–10rem at narrow widths. Fixture measured 270px label / 177px title at 1280px, 144px / 104px at 320px, normal word wrapping and no page overflow. |
| M10 | Email and birthday labels stack over values on narrow phones; email is LTR-isolated in Arabic, long values wrap only if needed. Verified 320px and 390px fixture without overflow. |

Additional Focus Room improvement: larger portrait-friendly scene, softened decorative layer with emphasis at top/edges, readable timer digits and progress against bright backgrounds, 44px Start/Reset. Optional Separate mobile background switch in Background & sound lets personal phone-sized layouts use their own selected scene; desktop stays unchanged, and disabling restores shared preference. Shared room backgrounds remain room-controlled. The fixture verified switching mobile and desktop independently, saved preference surviving reload, 592px scene at 390×844 and dark 72%-opacity timer backing.

Decoration Display options: button now sits below Collection mode and Movement and fits the layout; drawer has Profile/Workspace/Movement tabs with keyboard navigation and an always-reachable Done footer. Falling particles select has full available width, normal-sized gap (10–12px measured), and no large empty block. Verified at 320px English, 390px Arabic/RTL, and 1280px desktop with only one active panel, 44px footer button, and no horizontal overflow.

Verification: 181 frontend tests passed and production build passed; targeted isolated browser fixture checks above passed. No personal records or payments were changed in follow-up tests. Physical iOS/Android, virtual keyboard and zoom, actual camera/microphone, live payments, and admin phone screens still require separate acceptance testing. Do not claim physical-device sign-off.


### Additional review polish, 12:13 Amman
- Empty Day rhythm: minimum 64px content area and separate Unassigned button, confirmed at 320px EN, 390px AR and 1280px.
- Explore special collections: bright themed CTA, selected decoration cover and three staggered floating marks reusing WorkspaceEdges particle art; responsive bounds and reduced-motion handling verified at 320/390/1280px.
- Final frontend check: 181/181 passing and deployment build passed. Local only.

### Further visual review, 12:18 Amman
- Reusable themed decorated call-to-action now used for Appearance Explore special collections, Overview Start focusing/Continue, new-user Overview Set your rhythm, Day Choose a rhythm and locked Insights upgrade. Each decoration gallery action reuses one ornament from that card. Verified all routes at 320px English, 390px Arabic and 1280px desktop, including no-rhythm and locked-insight fixtures. The chart ornament experiment was removed at Asmaa’s request; bar heights and tooltip behavior remain unchanged.
- Mobile navigation drawer no longer clips its final content when decorations are active. Verified scroll-to-bottom at 320x360, 390x480 and 740x360, with 24px bottom space.
- Final 181/181 frontend tests and production build passed. No push/deploy.

- At 12:21 Amman, corrected the new-account Day rhythm callout: icon and text occupy two columns, button spans both below at phone widths; at 376x555 description takes two lines (32px), heading width 235px, CTA 295px, card height 154px. 320/390/1280 checks and 181 tests/build passed.

### Rhythm library / modal visual hierarchy, 12:26 Amman
- Quick rhythm modal has only Saved and Default tabs, defaults to Default with no saved rhythms. The list itself scrolls while modal header/current rhythm remain stationary. Full rhythms page retains All, Saved, Default and shares revised card styling. Search focus uses a single subtle accessible border on its wrapper, no double inner outline. Theme-compatible category accent surfaces and borders separate rhythm tiles; Special Collections has a valid 1px solid outer border, tinted fill and separated preview row. Active collection ornaments are positioned behind modal header chrome only and respect motion preference.
- Verified quick modal at 376x555, 390x844 Arabic, 1280x800 English in light/dark with 5 default rhythms; scroll-to-bottom reaches last card, outer modal scroll remains 0; Saved/Default tab switching and full-page All verified. Special Collection borders and modal ornaments verified. 181/181 client tests/build passed; local only.

### Full-width modal decorations and collection card separation (Jan 1)
- Decorated dialog header now spans all available width, with a surface-tinted scrim behind readable text and pointer-transparent artwork.
- Isolation tests with Gothic artwork: 390px Arabic header 340px/340px art, 1280px English header 988px/988px art. Last rhythm card reachable; modal scrollTop remains zero while list scrolls. Screenshots inspected.
- Collection tiles now use an explicit high-contrast theme-mixed border, a distinct surface, 1.1rem gap, and preview-action divider; verified solid 1px border at 376/390/1280px.

### Theme controls and edge-to-edge dialog refinement (Jan 1)
- Dialled dialog internal padding out of the artwork, not the text: Gothic cover now meets the outer rounded top and side edges at 390 and 1280px; child rhythm list still scrolls without moving the modal.
- Focus Room scene phase tabs, mobile timer/goal backing, time-chip and progress track use theme variables rather than fixed green. Tested cream light at 390px, Gothic Arabic dark at 390px, and vampire dark at 1280px; computed phase surface and text matched each palette, screenshots inspected. Independent mobile scene selection and refresh persisted.
- Habit and journal decoration symbols verified in three screen/theme/language configurations; locked access guarded on server, existing symbols retained when entitlement expires. Local test-payment actions checked without any real checkout.
- Rhythm list scroll verified at 376, 390 and 1280px; default templates remain free; custom structural editing/creation and AI suggestions require Premium or Testing ON.

### Public study-room directory (Jan 1)
- Two rooms per row at 320x640, 390x844 Arabic, 1280x800, and 740x360 landscape. The drawer itself has zero scroll range; the independent room grid reaches its last card and the heading stays stationary. No horizontal overflow; screenshots reviewed. 185 frontend tests and deployment build pass.

### Decoration gallery and symbol picker refinement (Jan 1)
- Gallery use/purchase buttons contain no illustrative icons; edit/delete and access badges remain. Native wheel scrolling chains into the outer page at the gallery boundary. Verified 320px English, 390px Arabic and 1280px, including visible titles/prices and 44px actions.
- Habit and journal decoration picker has two illustrated groups per row and 24px artwork, with scrolling bounded to the collection grid. 320px Arabic, 390px English and 1280px checks verified last card reachability, stationary modal, nine SVGs, locked upgrade/purchase dialogs, habit persistence and journal autosave/reopen.

### Mobile Focus Room controls and continuous scene (Jan 1)
- At the reported 437x544, 320x480 Arabic, 390x844 and 740x360 landscape, one gear opens a categorized side drawer; selecting settings dismisses that drawer. Desktop keeps its existing layout.
- The persistent music player is measured and its mobile anchor reserves the real player height; no remount or interruption was introduced. Start/Reset/session progress, music and Full view are separately reachable; bottom scroll results verified exact visible viewport bounds and no clipped buttons.
- The mobile page scrollbar has no reserved gutter; only an overlay thumb appears while scrolling. The same scene now begins at the header top and fades behind the title/controls; tested photo at 437x544, 320x480 and 740x360, with background and header tops both at y=68. Screenshots inspected.
- 185 client tests and deploy-mode build pass. Local changes have not yet been pushed or deployed.
- Follow-up at 260x544: navigation wordmark scales without overlapping profile (26-28px measured separation), timer phases remain one row, compact two-line current chunk and countdown align settings gear to within 1px. Both languages and 320px follow-up checked; all music buttons inside screen and bottom controls reachable. No change to desktop control layout.
