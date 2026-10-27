<#
.SYNOPSIS
  Layer 2 live YouTube canary for Horizon Shield (desktop). On demand only; not part of npm test.

.DESCRIPTION
  Plays each owner-approved video in tools\canary\youtube-videos.txt once (about 60 s each),
  muted, signed out, in a throwaway TEMP profile that is deleted afterwards. It never touches
  the owner's profile, settings or running VOID HORIZON (no single-instance lock is requested).
  Verdicts: PASS = played, no ad observed during this run; FAIL = ad observed;
  INCONCLUSIVE = consent page, bot check, unavailable video, player did not start or network error.

  Writes test-results\youtube-canary\<date>_<time>.json (git-ignored) and appends one summary row
  to docs\YOUTUBE-CANARY.md. On FAIL it updates the filter lists (into the throwaway profile only)
  and reruns once; both rows are recorded.

  Exit codes: 0 PASS, 1 FAIL, 2 INCONCLUSIVE, 3 could not run.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\canary\Invoke-YouTubeCanary.ps1"
#>
[CmdletBinding()]
param(
  [string]$VideoList,
  [ValidateSet('Balanced', 'Strict')][string]$Mode = 'Balanced',
  [ValidateSet('OwnerCache', 'Bundled')][string]$Lists = 'OwnerCache',
  [switch]$UpdateLists,
  [ValidateRange(20, 120)][int]$PlaySeconds = 60,
  [ValidateSet('automated', 'manual', 'owner-confirmed')][string]$Label = 'automated',
  [string]$Note = '',
  [switch]$SkipBuild,
  [switch]$NoRerun
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
if (-not $VideoList) { $VideoList = Join-Path $PSScriptRoot 'youtube-videos.txt' }
$Electron = Join-Path $Root 'node_modules\electron\dist\electron.exe'
$CanaryJs = Join-Path $Root 'out\test\youtube\canary.js'
$SummaryJs = Join-Path $Root 'out\test\youtube\canary-summary.js'
$ResultsDir = Join-Path $Root 'test-results\youtube-canary'

function Get-OwnerBrowser {
  # Main VOID HORIZON processes only (their parent is not another VOID HORIZON process).
  $all = @(Get-CimInstance Win32_Process -Filter "Name = 'VOID HORIZON.exe'" -ErrorAction SilentlyContinue)
  $ids = @($all | ForEach-Object { $_.ProcessId })
  @($all | Where-Object { $ids -notcontains $_.ParentProcessId } | ForEach-Object {
      [pscustomobject]@{ Id = $_.ProcessId; Started = $_.CreationDate.ToUniversalTime().ToString('o') } })
}

function Remove-CanaryProfile([string]$Path) {
  for ($i = 0; $i -lt 20 -and (Test-Path -LiteralPath $Path); $i++) {
    try { Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction Stop } catch { Start-Sleep -Milliseconds 500 }
  }
  -not (Test-Path -LiteralPath $Path)
}

function Invoke-CanaryRun([bool]$Update, [string]$RunNote) {
  $stamp = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd_HHmmss')
  $report = Join-Path $ResultsDir "$stamp.json"
  $profileDir = Join-Path ([IO.Path]::GetTempPath()) ('void-horizon-youtube-canary-' + [guid]::NewGuid().ToString('N').Substring(0, 12))
  New-Item -ItemType Directory -Path $profileDir | Out-Null
  $before = @(Get-OwnerBrowser)
  $arguments = @($CanaryJs, "--canary-profile=$profileDir", "--videos=$VideoList", "--out=$report", "--mode=$($Mode.ToLower())",
    "--lists=$(if ($Lists -eq 'Bundled') { 'bundled' } else { 'owner-cache' })", "--play-seconds=$PlaySeconds", "--label=$Label", "--commit=$script:Commit")
  if ($Update) { $arguments += '--update-lists' }
  Write-Host "[canary] Throwaway profile: $profileDir"
  $code = 3
  try {
    & $Electron @arguments | Out-Host
    $code = $LASTEXITCODE
  } finally {
    $deleted = Remove-CanaryProfile $profileDir
    Write-Host "[canary] Throwaway profile deleted: $deleted"
  }
  $after = @(Get-OwnerBrowser)
  $unchanged = $true
  foreach ($process in $before) {
    if (-not ($after | Where-Object { $_.Id -eq $process.Id -and $_.Started -eq $process.Started })) { $unchanged = $false }
  }
  if ($code -ne 0 -or -not (Test-Path -LiteralPath $report)) {
    Write-Warning "[canary] The canary did not finish (exit $code); no result row was recorded."
    return 'ERROR'
  }
  $isolation = Join-Path $ResultsDir "$stamp.isolation.json"
  [pscustomobject]@{
    ownerRunning = $before.Count; ownerProcessesBefore = $before; ownerProcessesAfter = $after
    ownerUnchanged = $unchanged; profileDeleted = $deleted
  } | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $isolation -Encoding UTF8
  $summaryArgs = @($SummaryJs, "--report=$report", "--isolation=$isolation")
  if ($RunNote) { $summaryArgs += "--note=$RunNote" }
  & node @summaryArgs | Out-Host
  if ($LASTEXITCODE -ne 0) { throw 'Could not record the canary summary row.' }
  if (-not $deleted) { Write-Warning "[canary] Delete the leftover throwaway profile manually: $profileDir" }
  if (-not $unchanged) { Write-Warning '[canary] The owner browser process list changed during the run; check it.' }
  Write-Host "[canary] Report: $report"
  (Get-Content -LiteralPath $report -Raw | ConvertFrom-Json).overall
}

Set-Location -LiteralPath $Root
if (-not (Test-Path -LiteralPath $VideoList)) { Write-Error "Video list not found: $VideoList"; exit 3 }
if (-not (Select-String -LiteralPath $VideoList -Pattern '^#\s*approved-by-owner:\s*\d{4}-\d{2}-\d{2}\s*$' -Quiet)) {
  Write-Host '[canary] NOT RUN: the owner has not approved the video list ("# approved-by-owner: YYYY-MM-DD").'
  exit 3
}
if (-not (Test-Path -LiteralPath $Electron)) { Write-Error 'Electron is not installed; run npm ci first.'; exit 3 }
if (-not $SkipBuild) {
  & npm run build | Out-Host
  if ($LASTEXITCODE -ne 0) { Write-Error 'Build failed.'; exit 3 }
}
New-Item -ItemType Directory -Force -Path $ResultsDir | Out-Null
$script:Commit = (& git rev-parse --short HEAD).Trim()
if (& git status --porcelain --untracked-files=no) { $script:Commit += '+dirty' }

Write-Host '[canary] A muted VOID HORIZON test window opens for a few minutes. Please leave it alone; your own browser is not touched.'
$overall = Invoke-CanaryRun $UpdateLists.IsPresent $Note
if ($overall -eq 'FAIL' -and -not $UpdateLists -and -not $NoRerun) {
  Write-Host '[canary] FAIL: updating the filter lists (throwaway profile only) and rerunning once in 30 s.'
  Start-Sleep -Seconds 30
  $overall = Invoke-CanaryRun $true 'rerun after FAIL with freshly updated lists'
}
Write-Host "[canary] Overall: $overall"
switch ($overall) { 'PASS' { exit 0 } 'FAIL' { exit 1 } 'INCONCLUSIVE' { exit 2 } default { exit 3 } }
