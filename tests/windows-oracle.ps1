# Optional independent clock check for Windows with PowerShell 7 and IANA mapping.
# Does not require a live time service or write any files.
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
  $script = @"
const E = require("./src/engine.js");
const samples = [];
for (const [zone, month, day] of [
  ["America/New_York",3,10],["America/New_York",11,3],
  ["Australia/Lord_Howe",4,7],["Australia/Lord_Howe",10,6],
  ["Europe/London",3,31],["Europe/London",10,27],
  ["Asia/Kathmandu",1,15],["Asia/Kolkata",2,29],
  ["Pacific/Chatham",4,7],["Pacific/Chatham",9,29],["Pacific/Kiritimati",5,1]
]) {
  const dayStart = Date.UTC(2024,month-1,day)/60000;
  for (let m=dayStart-18*60; m<dayStart+36*60; m+=15) {
    const l=E.local(zone,m);
    samples.push([zone,m,E.iso(l.day)+" "+E.hm(l.clock),l.offset]);
  }
}
process.stdout.write(JSON.stringify(samples));
"@
  $data = $script | node -
  if ($LASTEXITCODE -ne 0) {throw 'Node projection failed.'}
  $all = $data | ConvertFrom-Json
  if ($all.Count -ne 2376) {throw 'Unexpected sample count.'}
  $zones = @{}
  foreach ($item in $all) {
    $id = $item[0]
    if (-not $zones.ContainsKey($id)) {
      $zones[$id] = [TimeZoneInfo]::FindSystemTimeZoneById($id)
    }
    $utc = [DateTimeOffset]::FromUnixTimeSeconds(([long]$item[1])*60)
    $local = [TimeZoneInfo]::ConvertTime($utc, $zones[$id])
    $expected = $local.ToString('yyyy-MM-dd HH:mm',[Globalization.CultureInfo]::InvariantCulture)
    if (($expected -ne $item[2]) -or ($local.Offset.TotalMinutes -ne $item[3])) {
      throw "Clock mismatch for $id at $utc : $expected versus $($item[2])"
    }
  }
  Write-Output "TimeZoneInfo vs Intl: $($all.Count) instants, $($zones.Count) zones, no mismatches."
} finally {
  Pop-Location
}
