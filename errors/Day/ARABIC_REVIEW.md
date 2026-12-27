# Day page: Arabic and layout review

Updated 27 December 2026. Implementation is ready for the user's visual review; do not treat these manual checks as passed.

## Implemented

- Arabic Day labels, dates, time ranges, counters, plural forms, reminders and common form/validation messages.
- Built-in rhythm labels translate; personal task titles and custom names stay as saved.
- Country display names and searchable local-time choices preserve the original submitted values.
- The logo stays C + hunked. Left sidebar: brand/streak left, controls right. Right sidebar: brand/streak right, controls left.
- The sidebar is fixed. Only its navigation list scrolls; the brand, streak and account area remain in place. Page and navigation tracks are hidden without disabling scrolling.
- A reusable footer groups product, contact and legal links. It supports public pages and signed-in pages, respects Arabic/themes, and returns the correct scroll container to the top.

## Please review on Day

- [ ] Check both left and right sidebar positions, including a short window and browser zoom.
- [ ] Scroll the page and sidebar navigation independently; confirm the header/account area stays visible.
- [ ] Check Arabic task creation, editing, bulk actions, checklists and rhythm/location dialogs.
- [ ] Check mixed Arabic/English personal titles, long names, dates and time ranges.
- [ ] Missed/previous-chunk review includes unfinished tasks from today only. A previous chunk from yesterday must appear only through overdue review, including after midnight.
- [ ] Check the footer in light/dark mode, narrow screens, its actual links and Back to top.
- [ ] Footer page links open at the top, including links to the current page. Back to top floats outside the footer after one full screen has scrolled away; it responds to page scrolling, not task-list/sidebar scrolling.

## Automated verification

- Vite production build passed.
- 39 client/launcher logic tests passed, including seven localization tests for Arabic plurals, interpolation, built-in versus personal labels, dates, countries and time validation.
- Footer, sidebar layout, locale files and shared dialog targeted lint passed.
- No browser or live screen was opened. Actual visual layout, scrolling and device behavior remain manual checks.

Stay on Day until the user approves moving to another page. Earlier General/Focus notes and pending production integrations remain separate work; this review does not mark every error-folder item complete.
