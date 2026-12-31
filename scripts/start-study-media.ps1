[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'study-media-processes.ps1')
$projectRoot = Split-Path -Parent $PSScriptRoot
$serverRoot = Join-Path $projectRoot 'server'
$localRoot = Join-Path $projectRoot '.local/study-media'
$executable = Join-Path $localRoot 'livekit-server.exe'
$configPath = Join-Path $localRoot 'livekit.yaml'
if (!(Test-Path -LiteralPath $executable) -or !(Test-Path -LiteralPath $configPath)) { throw 'Run scripts/setup-study-media.ps1 first.' }
$pidPath = Join-Path $localRoot 'processes.json'
if (Test-Path -LiteralPath $pidPath) {
    $previous = Get-Content -LiteralPath $pidPath -Raw | ConvertFrom-Json
    foreach ($item in $previous) {
        if (Get-VerifiedStudyMediaProcess -Entry $item) { throw 'A previous media process is still running. Use scripts/stop-study-media.ps1 first.' }
    }
}
$mediaProcess = Start-Process -FilePath $executable -ArgumentList @('--config', ('"' + $configPath + '"')) -WorkingDirectory $localRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $localRoot 'server.log') -RedirectStandardError (Join-Path $localRoot 'server-errors.log') -PassThru
if ($mediaProcess.WaitForExit(750)) { throw 'The media server exited during startup. Check .local/study-media/server-errors.log; port 7880 may already be occupied.' }
$workerProcess = Start-Process -FilePath (Get-Command php).Source -ArgumentList @('artisan', 'study:media-watch') -WorkingDirectory $serverRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $localRoot 'worker.log') -RedirectStandardError (Join-Path $localRoot 'worker-errors.log') -PassThru
if ($workerProcess.WaitForExit(500)) { $mediaProcess.Kill(); throw 'The policy worker exited during startup. Check .local/study-media/worker-errors.log.' }
@($mediaProcess, $workerProcess) | ForEach-Object { @{ id=$_.Id; started_ticks=[string]$_.StartTime.ToUniversalTime().Ticks } } | ConvertTo-Json | Set-Content -LiteralPath $pidPath
Write-Host 'Started local media server and policy worker in the background. Stop them with scripts/stop-study-media.ps1.'
