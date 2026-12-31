# Free local Study together setup

No Gemini key, OpenRouter key, paid LiveKit subscription, cloud account, or credit card is needed for this local media setup. Running media on a public website still needs suitable hosting and bandwidth. The provided setup is intentionally restricted to one computer.

## What already works without the optional media setup

Study together entry, five permanent public rooms, free joining, paid hosting entitlements, chat, shared timers, task lists, and the existing six-person voice-only fallback remain available. Camera room creation fails closed until the media prerequisites are ready.

## Prepare and start

Root shortcuts are now available: `npm run setup:media` performs the setup below, then `npm run dev` runs Vite, Laravel, the queue worker, and prepared camera services together. Use Ctrl+C to stop this launcher's services. The standalone scripts below remain available; stop them before switching to the combined launcher so the ports are free.

Use Windows PowerShell 5.1 or PowerShell 7 in the project root. Keep your existing Laravel `.env` at `APP_ENV=local`. The script changes only the local media entries and keeps credentials in ignored `.env` / `.local` files. It installs free dependencies and applies pending local migrations. It does not install a global service, edit the firewall, or purchase anything.

```powershell
./scripts/setup-study-media.ps1
./scripts/start-study-media.ps1
```

The setup script uses the official Windows AMD64 LiveKit **v1.14.1** release and verifies SHA-256 before extraction:

```text
e97e314cde8907ed0a99aebca43f569f9e1ddb0a04e995c37bd04c4acf202734
```

It installs `livekit-client` **2.26.3** and `@livekit/track-processors` **0.9.1** into the separate `client/media` package. The generated ESM bundle goes into `client/public/vendor/study-media/`. The regular app build stays independent of these optional dependencies. It adds the established `firebase/php-jwt` PHP package for signing and verification. Review and commit the genuine package-manager lockfile changes once installation succeeds; none were fabricated during implementation.

The PHP signing dependency now uses the Windows-safe `~7.3.1` range. The original caret argument was stripped by `composer.bat`, selecting an exact v6 release that Composer blocked due to security advisories. Security blocking stays enabled. Setup runs the signing integration test after installing the package and stops if it fails. The local key-generation code supports both Windows PowerShell 5.1 and PowerShell 7.

If network restrictions prevent downloads in the agent's terminal, run the script yourself from a terminal with normal network access. If you already downloaded and verified the official executable, place `livekit-server.exe` in `.local/study-media/` and run setup with `-SkipDownload`.

Run the existing application normally in separate terminals:

```powershell
# Terminal 1, server directory
php artisan serve --host=127.0.0.1 --port=8000

# Terminal 2, client directory
npm run dev

# Terminal 3, server directory
php artisan study:doctor
```

Use the frontend's localhost URL. Its existing API base URL, Sanctum stateful domains, and session cookie settings must agree with your normal development setup. The supplied media server and webhook use `127.0.0.1:7880` and Laravel port `8000`.

`start-study-media.ps1` launches the local SFU and Laravel policy worker hidden, records their process IDs/start times, and writes logs inside ignored `.local/study-media/`. It refuses to launch another copy while its saved processes are alive. Run this when done:

```powershell
./scripts/stop-study-media.ps1
```

The stop script checks process start times before stopping saved IDs. It accepts older ISO/date records and now saves UTC ticks as a string, avoiding PowerShell's automatic JSON date conversion. It does not stop unrelated PHP or Node processes. If Windows denies stopping a process created in your terminal, run `npm run media:stop` from that same terminal/account; do not stop all PHP processes. The launcher now checks whether its native server exits immediately rather than reporting a false successful start.

## Custom backgrounds: enable PHP image processing

GD is installed with this computer's PHP but disabled in its normal configuration. The root `dev`, `doctor`, and server-test commands now enable the installed extension using ignored project-local scan settings in `.local/php/chunked-gd.ini`. Global `php.ini` was not edited. Restart the current `dev` command once, then use `./chunked doctor` to verify image processing. Laravel's dev-server child inherits the scan setting. On a different computer without the GD library, that extension must still be installed; blur and prepared camera effects remain browser features.

The local upload limits support room-background videos up to 100 MB; Laravel still validates camera/room images separately at 5 MB. The room owner shares a page scene through Room background, while personal camera effects remain separate.

## Test hosting without payment

Five fixed public rooms are free to join with an existing verified account. To test creation, use an existing verified local test account:

```powershell
# In server; replace the example address with your local account
php artisan study:enable-local-host test@example.com
```

This grants a one-day local test subscription. It does not contact a payment provider or create a transaction and refuses production environments. It does not change your separate free guest account.

## Configuration that matters

For the single-computer local setup, WebRTC explicitly gathers loopback candidates and filters UDP to 127.0.0.1/32; this avoids advertising an address on a different interface. Restart the development launcher after changing the media configuration. The generated `livekit.yaml` binds to loopback, disables automatic room creation (`room.auto_create: false`), disables remote unmuting, and enables signed room/track webhooks. Keep these settings. Starting with plain `--dev` defaults is insufficient for the app's revocation design.

Keep `php artisan study:media-watch` running alongside LiveKit. A stale/missing worker heartbeat prevents new media token issuance and camera-room creation/joining. The worker reconciles every two seconds. After source changes, restart the worker so it loads the current PHP code.

When rebuilding for deployment, build optional media first, then the normal app so Vite copies the public vendor bundle:

```powershell
# In client, after npm --prefix media install succeeds
npm run build:media
npm run build
```

## Before using different devices or deploying

The loopback URLs deliberately do not work on another person's device. Internet access requires a separately planned HTTPS/WSS deployment, reachable WebRTC ports, TURN as needed, strong private keys, correct callback URL, shared Laravel cache, worker supervision, and capacity/network testing. Never expose the generated local configuration or enable a 200-person allowance as proof of tested support.

Official release: https://github.com/livekit/livekit/releases/tag/v1.14.1

Official configuration: https://github.com/livekit/livekit/blob/master/config-sample.yaml
