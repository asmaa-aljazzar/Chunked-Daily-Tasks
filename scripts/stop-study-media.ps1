[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'study-media-processes.ps1')
$projectRoot = Split-Path -Parent $PSScriptRoot
$pidPath = Join-Path $projectRoot '.local/study-media/processes.json'
if (!(Test-Path -LiteralPath $pidPath)) { Write-Host 'No saved media processes.'; return }
foreach ($item in (Get-Content -LiteralPath $pidPath -Raw | ConvertFrom-Json)) {
    $running = Get-VerifiedStudyMediaProcess -Entry $item
    if ($running) { Stop-Process -Id $running.Id }
}
Remove-Item -LiteralPath $pidPath
Write-Host 'Stopped the saved local media processes.'
