# Chunked

Focus Room fixes and manual retest list: [`errors/Focus_room/RETEST_AFTER_FIXES.md`](errors/Focus_room/RETEST_AFTER_FIXES.md). Feature access and paid-plan boundaries: [`FEATURE_ACCESS.md`](FEATURE_ACCESS.md). General-site requests remain separately categorized in [`errors/other.md`](errors/other.md).

Run commands from this root folder. No root npm dependencies need installing.

## Everyday development

Open PowerShell in the `Chunked-v2` project folder and run:

```powershell
.\chunked dev
```

This starts the frontend, Laravel API, queue worker, and camera services when their local setup is ready. Keep the terminal open while working. Press **Ctrl+C** to stop the services started by this command. Frontend edits update through Vite; you do not need to build after each change.

**Normally, `dev` is the only command you need each day.** Do not repeat installation or media setup on every startup.

## Switching from the old separate media launcher

Stop any earlier separate Vite/Laravel terminals with Ctrl+C. Then, in the project root, run these in order:

```powershell
.\chunked media:stop
.\chunked dev
```

This cleanup is only needed when older standalone media processes are still running. After switching, use just `.\chunked dev` next time. If a port is already in use, stop the earlier service before starting another copy.

## First-time camera setup

On a new computer, after the normal frontend/backend dependencies and local environment are configured:

```powershell
.\chunked setup:media
```

Wait for setup to finish successfully, then run:

```powershell
.\chunked dev
```

Setup installs the free local media dependencies. Repeat it only when rebuilding that setup or following an installation update, not for ordinary development.

## Production build

To prepare build files:

```powershell
.\chunked build
```

This builds the optional installed media bundle and frontend, and prepares Laravel's autoloader and views. It does not start the development servers or deploy the website. You do not need this command for daily development.

## Troubleshooting and command reference

Check camera prerequisites with:

```powershell
.\chunked doctor
```

The combined local launcher enables an already-installed PHP GD extension through ignored `.local/php/chunked-gd.ini`, without editing the system PHP configuration. After updating the launcher, restart `dev` once to apply this to the API process. This enables custom camera-background image uploads. Directly running `php artisan serve` may use different extension settings.

In shared rooms, the owner chooses the scene from **Room settings menu → Room background**. Everyone sees that selection; personal sound settings and camera background effects remain separate. Your own camera appears in the participant grid, and the controls stay outside the timer's scrolling area. Camera setup appears on first entry or page refresh; ordinary on/off clicks reuse the approved settings for that visit. Open **Camera settings** explicitly to change devices or effects. Browser/device permission revocation can still cause a native permission prompt.

The following npm commands are equivalent shortcuts and can also be run from the root:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts Vite, Laravel API, and Laravel queue worker together; also starts camera services when their local setup is ready |
| `npm run dev:basic` | Starts frontend/backend/queue without camera services |
| `npm run dev:media` | Starts all five services; fails clearly if camera setup is incomplete |
| `npm run dev:plan` | Shows what would start without starting anything |
| `npm run build` | Builds installed optional media first, builds React, then optimizes Laravel autoloading and compiles Blade views |
| `npm run setup:media` | One-time free media setup; does not run on ordinary startup |
| `npm run media:stop` | Stops media previously launched with the standalone PowerShell script |
| `npm run doctor` | Checks local media prerequisites |
| `npm test` | Runs frontend/launcher tests, then Laravel tests |

In PowerShell you can also use `./chunked.ps1 dev` or `./chunked.ps1 build`.

Stop earlier separate Vite/Laravel/media processes before switching to the root development command. It checks occupied ports and does not kill unrelated processes. Ctrl+C stops the processes it started. No browser opens automatically. Camera setup/start/stop scripts are currently for Windows.

`build` prepares files; `dev` runs services. The backend uses PHP rather than a JavaScript compilation step: its build command optimizes the Composer autoloader and caches views. It does not install production dependencies, change environment settings, migrate the database, cache configuration/routes, or deploy the website. When media dependencies are absent, a normal build explicitly skips cameras; `npm run build:media` requires them.

Study together architecture and learning notes: [docs/study-together-learning-notes.md](docs/study-together-learning-notes.md).

Free local media setup: [docs/study-together-setup.md](docs/study-together-setup.md).

Verification and two-user testing: [docs/study-together-testing.md](docs/study-together-testing.md).

## Public pages and administration

The landing page is at `/`. Sign-in includes **Forgot password?**; email links open the password-reset form. Admin includes user search/details, room moderation, plan AI allowances, and a system readiness page. Implementation details, mail setup and manual checks: [docs/landing-auth-admin.md](docs/landing-auth-admin.md).
