# Day and general-site changes: learning notes

Updated 27 December 2026. Read this after the product review; it describes the code, not browser test results.

## Shared dialogs and menus

`Modal.jsx` tracks the top dialog and counts scroll locks. Replacing a dialog must not briefly layer an old dark backdrop over a new one. A child can provide Back for its parent and X to close the whole flow. Exit snapshots copy theme variables and SVG filter definitions so the mascot keeps its colors during the closing animation.

`DropdownMenu.jsx` uses real menu roles, keyboard navigation and checked submenu choices. Submenus open to a side with available space and reverse their preferred direction in RTL. These remain menus; room settings and optional tools use the existing reusable side panel.

## Task moves and historical rhythms

Native drag data identifies task IDs; the drag image is the whole item. Dropping selected tasks on a chunk reuses Laravel's existing atomic review endpoint. Frontend drag data is not authorization: the server validates owned tasks, target date and destination chunks.

`day_rhythm_snapshots` stores a rhythm definition for a user and date, including location settings needed to calculate that date's local times. Today can change; a recorded past date stays stable until an explicit date-specific switch. Task records are not duplicated. Before changing a saved rhythm, referenced past dates are frozen. Existing historical data that was already overwritten before snapshots existed cannot be reconstructed reliably.

Redux caches up to 30 visited dates and their rhythm responses. Selected-date history and the current active rhythm are separate values: browsing yesterday must not change today's rhythm. Explicit switching remaps tasks with matching chunk names; unmatched tasks become Unassigned. Existing deletion behavior still unassigns tasks from deleted chunks; their stored name remains available as history, but deleting a rhythm/chunk is not a complete historical task-membership archive.

## Refresh, drafts and appearance

`useModalDraft` stores fields and editor metadata in sessionStorage under a user/form key. It preserves unfinished work without creating an incomplete database task. Saving clears the relevant draft. Some flows, especially camera permission requests and destructive confirmations, deliberately do not replay automatically. Browser storage may be disabled or cleared; it is not a cross-device backup.

`theme-bootstrap.js` reads only validated color values and a light/dark mode from a same-tab theme hint before the workspace paints. The server preference replaces this hint after authentication. Public sign-in pages keep the default theme, and signing out clears the hint. No session credentials or user content are cached by this feature.

Logo highlights now animate opacity over static shapes and static glow instead of changing a filter every frame. The mascot has an immediate lightweight SVG fallback while Rive loads. Both preserve reduced-motion behavior. Visual smoothness still needs a device check.

## Arabic and optional setup

`I18nProvider` reads the authenticated user's saved language and sets the document language/direction. `useI18n().t()` translates known interface labels; user titles and notes are not translated. Logical spacing utilities (`start`, `end`, `ms`, `ps`) avoid reversing physical margins incorrectly. The user's chosen navigation edge remains a physical preference.

The core Day, Goals, Focus and Settings labels have Arabic translations. English fallback remains for untranslated long help/error messages and parts of secondary/admin screens; this is not a claim of complete translation coverage. Browser checks must cover Arabic labels, mixed-language user content, truncation and device controls.

`onboarding_answers` stores allowed question keys and JSON values, unique per user/question. Location remains in the existing local-time settings. Setup is optional, can be skipped, and can be reopened from Settings or Dashboard. New routine defaults cover preferred work time, day style, focus duration and a planning goal. Earlier confirmed context supported optional location and structured routine answers; a complete earlier questionnaire was not found.

Routine answers reach task AI only with the separate routine consent flag. This does not grant access to reflection text. Journal consent remains a separate setting/request. The inspected task AI still uses Gemini; an OpenRouter migration has not been performed or represented as complete.

## Watch and dashboard

Following the owner's Watch is optional per member and room. It uses the existing owner playback state and provider player APIs; polling and provider restrictions mean it is approximate synchronization. The owner sees the provider's exposed playlist in a bounded scrolling list. A provider can expose an incomplete/unavailable list; no playlist metadata service or paid API was added.

Dashboard metrics use actual signed-in task/goal/habit data and saved focus history. The task ring is completed tasks divided by today's tasks, with an explicit zero state. It is not a score for the user's wellbeing or a forecast. Animations respect reduced-motion preferences.

## Billing and public pages

Plan names are display text. Laravel entitlements and limits control access. The shared crown action opens one comparison for Free and all configured paid plans. Stripe hosted Checkout and customer Portal are optional integrations; see `billing-setup.md` for configuration and verification limits.

The checkout return URL never grants a plan. Signed webhook events trigger a fresh provider subscription lookup, then synchronize local access under database locks. Event receipts handle retries; subscription guards serialize different events for the same subscription. The account refresh after checkout preserves the running Focus session while checking access.

The footer uses the owner's supplied `mailto:chunked.app@gmail.com`, `/privacy`, and `/terms`. No social URLs were invented. Both pages are readable without signing in; signed-in users can navigate there without remounting their persistent Focus session. Review `privacy-launch-review.md` before public launch.

## Styling and packages

React JSX, Tailwind, Redux and Laravel remain the foundation. No UI, chart or drag library was added. The task ring is inline SVG. CSS is used for existing notebook surfaces, clipping, media layouts, keyframes, pseudo-elements and responsive details that are clearer there. Colors use existing theme variables; chosen notebook ink and user background colors remain personal content.

The optional Stripe PHP SDK is not installed in this workspace. Composer could not reach the dependency host during installation. No live charge, AI call, provider playback, device permission or load test was run as part of automated verification.
