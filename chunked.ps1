[CmdletBinding()]
param([ValidateSet('dev', 'dev:basic', 'dev:media', 'dev:plan', 'build', 'build:client', 'build:server', 'build:media', 'setup:media', 'media:start', 'media:stop', 'doctor', 'test', 'test:client', 'test:server')][string]$Command = 'dev')
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    & npm run $Command
    $resultCode = $LASTEXITCODE
} finally { Pop-Location }
exit $resultCode
