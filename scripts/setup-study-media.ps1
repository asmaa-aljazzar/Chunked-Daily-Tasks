[CmdletBinding()]
param([switch]$SkipDownload)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$serverRoot = Join-Path $projectRoot 'server'
$clientRoot = Join-Path $projectRoot 'client'
$localRoot = Join-Path $projectRoot '.local/study-media'
$environmentPath = Join-Path $serverRoot '.env'
if (!(Test-Path -LiteralPath $environmentPath)) { throw 'Configure server/.env for local development first.' }
$environment = [IO.File]::ReadAllText($environmentPath)
if ($environment -notmatch '(?m)^APP_ENV=local\s*$') { throw 'This setup is only for APP_ENV=local. It binds media to this computer.' }
New-Item -ItemType Directory -Path $localRoot -Force | Out-Null

# Source dependencies and lockfiles are managed by the package managers, never invented.
Push-Location $serverRoot
try {
    # A tilde range survives composer.bat's Windows argument handling; the old
    # caret was stripped and pinned the installation to an affected v6 release.
    & composer require 'firebase/php-jwt:~7.3.1' --no-interaction
    if ($LASTEXITCODE -ne 0) { throw 'Composer installation failed. Security advisory checks remain enabled; resolve the reported error before starting media.' }
    & php artisan test --compact --filter=StudyMediaSigningTest
    if ($LASTEXITCODE -ne 0) { throw 'The installed JWT library failed the media signing check. Setup stopped before starting media.' }
}
finally { Pop-Location }
Push-Location $clientRoot
try {
    & npm --prefix media install
    if ($LASTEXITCODE -ne 0) { throw 'Media dependency installation failed.' }
    & npm run build:media
    if ($LASTEXITCODE -ne 0) { throw 'Media bundle build failed.' }
} finally { Pop-Location }

if (!$SkipDownload) {
    $archive = Join-Path $localRoot 'livekit_1.14.1_windows_amd64.zip'
    Invoke-WebRequest -Uri 'https://github.com/livekit/livekit/releases/download/v1.14.1/livekit_1.14.1_windows_amd64.zip' -OutFile $archive
    $expectedHash = 'e97e314cde8907ed0a99aebca43f569f9e1ddb0a04e995c37bd04c4acf202734'
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedHash) { throw 'LiveKit archive checksum did not match the official release. Nothing was extracted.' }
    Expand-Archive -LiteralPath $archive -DestinationPath $localRoot -Force
}
if (!(Test-Path -LiteralPath (Join-Path $localRoot 'livekit-server.exe'))) { throw 'Place the official Windows livekit-server.exe in .local/study-media, then run this script with -SkipDownload.' }

$keyName = 'chunked-local'
$existingSecret = [regex]::Match($environment, '(?m)^LIVEKIT_API_SECRET=([a-f0-9]{64})\s*$')
$secretValue = if ($existingSecret.Success) { $existingSecret.Groups[1].Value } else {
    # Compatible with Windows PowerShell 5.1 as well as PowerShell 7.
    $secretBytes = New-Object byte[] 32
    $randomSource = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $randomSource.GetBytes($secretBytes) } finally { $randomSource.Dispose() }
    [BitConverter]::ToString($secretBytes).Replace('-', '').ToLowerInvariant()
}
$entries = [ordered]@{ FOCUS_MEDIA_ENABLED='true'; FOCUS_ROOM_MEMBER_LIMIT='6'; LIVEKIT_SERVER_URL='http://127.0.0.1:7880'; LIVEKIT_PUBLIC_URL='ws://127.0.0.1:7880'; LIVEKIT_API_KEY=$keyName; LIVEKIT_API_SECRET=$secretValue }
foreach ($entry in $entries.GetEnumerator()) {
    $pattern = '(?m)^' + [regex]::Escape($entry.Key) + '=.*$'
    $line = $entry.Key + '=' + $entry.Value
    if ($environment -match $pattern) { $environment = [regex]::Replace($environment, $pattern, $line) }
    else { $environment = $environment.TrimEnd() + "`n" + $line + "`n" }
}
[IO.File]::WriteAllText($environmentPath, $environment)
$configuration = @"
port: 7880
bind_addresses:
  - 127.0.0.1
rtc:
  tcp_port: 7881
  udp_port: 7882
  node_ip: 127.0.0.1
  use_external_ip: false
  enable_loopback_candidate: true
  ips:
    includes:
      - 127.0.0.1/32
room:
  auto_create: false
  enable_remote_unmute: false
  enable_full_room_in_webhooks: true
keys:
  ${keyName}: $secretValue
webhook:
  api_key: $keyName
  urls:
    - http://127.0.0.1:8000/api/focus-room-media/webhook
logging:
  level: warn
"@
[IO.File]::WriteAllText((Join-Path $localRoot 'livekit.yaml'), $configuration)
Push-Location $serverRoot
try {
    & php artisan config:clear
    if ($LASTEXITCODE -ne 0) { throw 'Could not clear the local configuration cache.' }
    & php artisan migrate --force
    if ($LASTEXITCODE -ne 0) { throw 'Local migration failed.' }
} finally { Pop-Location }
Write-Host 'Local setup prepared. No paid account or service was created.'
Write-Host 'Run scripts/start-study-media.ps1, keep Laravel on 127.0.0.1:8000 and Vite running, then run php artisan study:doctor in server.'
