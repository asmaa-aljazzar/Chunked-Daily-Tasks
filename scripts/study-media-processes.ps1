function Get-VerifiedStudyMediaProcess {
    param([Parameter(Mandatory = $true)]$Entry)
    $running = Get-Process -Id $Entry.id -ErrorAction SilentlyContinue
    if (!$running) { return }
    try {
        if ($Entry.started_ticks) { $expectedTicks = [long]::Parse([string]$Entry.started_ticks, [Globalization.CultureInfo]::InvariantCulture) }
        elseif ($Entry.started -is [DateTime]) { $expectedTicks = $Entry.started.ToUniversalTime().Ticks }
        else { $expectedTicks = [DateTimeOffset]::Parse([string]$Entry.started, [Globalization.CultureInfo]::InvariantCulture).UtcDateTime.Ticks }
        if ($running.StartTime.ToUniversalTime().Ticks -eq $expectedTicks) { return $running }
    } catch { return }
}
