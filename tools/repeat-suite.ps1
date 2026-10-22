# Repeat one native npm test suite to hunt intermittent failures (BUG-065/066).
# Each run's full output is kept only when it fails; a summary line is printed per run.
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\repeat-suite.ps1 -Suite test:beforeunload -Runs 25 -Label bug065
param(
  [Parameter(Mandatory = $true)][string]$Suite,
  [int]$Runs = 20,
  [Parameter(Mandatory = $true)][string]$Label
)
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'test-results'
New-Item -ItemType Directory -Force -Path $out | Out-Null
$summary = Join-Path $out "$Label-repeat-summary.txt"
"suite=$Suite runs=$Runs started=$(Get-Date -Format o)" | Set-Content -Encoding utf8 $summary
$failures = 0
for ($i = 1; $i -le $Runs; $i++) {
  $log = Join-Path $out ("{0}-run{1:D2}.log" -f $Label, $i)
  $start = Get-Date
  & npm.cmd run $Suite *> $log
  $code = $LASTEXITCODE
  $seconds = [math]::Round(((Get-Date) - $start).TotalSeconds, 1)
  $line = "run $i exit=$code seconds=$seconds"
  if ($code -ne 0) { $failures++ } else { Remove-Item -LiteralPath $log }
  $line | Add-Content -Encoding utf8 $summary
  $line
}
"failures=$failures/$Runs finished=$(Get-Date -Format o)" | Add-Content -Encoding utf8 $summary
"failures=$failures/$Runs"
