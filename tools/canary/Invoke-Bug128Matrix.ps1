<#
.SYNOPSIS
  BUG-128 diagnostic matrix: which part of EasyList (or our player pruning) makes YouTube refuse playback.

.DESCRIPTION
  Runs the Layer 2 canary once per variant and repetition, in random order, each in its own
  throwaway TEMP profile (signed out, muted, deleted afterwards). Variants (see
  test\youtube\bug128-variants.ts):
    A  production: EasyList on, pruning on        D  EasyList cosmetic rules only, pruning off
    B  EasyList on, pruning off                    E  owner's workaround: EasyList off, pruning off
    C  EasyList network rules only, pruning off    F  EasyList off, pruning forced on
  Every run uses the same list bytes: on first use the owner's downloaded lists are copied
  (read only) to test-results\bug128\filters and their SHA-256 checked against the manifest.
  Nothing is written to the owner's profile, settings or list cache, and no summary row is
  added to docs\YOUTUBE-CANARY.md (this is diagnosis, not a canary verdict).

  -SignedIn (owner decision 2026-10-31): one throwaway TEMP profile is created first and a test
  window opens on youtube.com; the owner signs in there by hand (only cookie names are checked).
  Every run then reuses that profile, and it is deleted at the end, whatever happens. The owner's
  own profile is never used. Videos watched there join the account's YouTube history.

  Results: test-results\bug128\<date>_<time>\NN_<variant>.json, refusal/ad screenshots, and
  summary.json from out\test\youtube\bug128-summary.js.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\canary\Invoke-Bug128Matrix.ps1" -Variants A -Repeat 1

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\canary\Invoke-Bug128Matrix.ps1"
#>
[CmdletBinding()]
param(
  [ValidateSet('A', 'B', 'C', 'D', 'E', 'F')][string[]]$Variants = @('A', 'B', 'C', 'D', 'E', 'F'),
  [ValidateRange(1, 5)][int]$Repeat = 2,
  [ValidateRange(20, 120)][int]$PlaySeconds = 20,
  [ValidateSet('Balanced', 'Strict')][string]$Mode = 'Strict',
  [switch]$SignedIn,
  [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$VideoList = Join-Path $PSScriptRoot 'youtube-videos.txt'
$Electron = Join-Path $Root 'node_modules\electron\dist\electron.exe'
$CanaryJs = Join-Path $Root 'out\test\youtube\canary.js'
$SummaryJs = Join-Path $Root 'out\test\youtube\bug128-summary.js'
$Snapshot = Join-Path $Root 'test-results\bug128\filters'
$OwnerCache = Join-Path $env:APPDATA 'VOID HORIZON\filters'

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

function Get-Sha256([string]$Path) {
  # .NET directly: Get-FileHash can be unavailable in a child PowerShell (BUG-107).
  $stream = [IO.File]::OpenRead($Path)
  try { -join ([Security.Cryptography.SHA256]::Create().ComputeHash($stream) | ForEach-Object { $_.ToString('x2') }) }
  finally { $stream.Dispose() }
}

function Save-ListSnapshot {
  if (Test-Path -LiteralPath (Join-Path $Snapshot 'manifest.json')) { return }
  $manifestPath = Join-Path $OwnerCache 'manifest.json'
  if (-not (Test-Path -LiteralPath $manifestPath)) { throw "No downloaded lists found at $OwnerCache" }
  $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
  New-Item -ItemType Directory -Force -Path $Snapshot | Out-Null
  foreach ($list in $manifest.lists) {
    $name = "$($list.sha256).txt"
    Copy-Item -LiteralPath (Join-Path $OwnerCache $name) -Destination (Join-Path $Snapshot $name)
    if ((Get-Sha256 (Join-Path $Snapshot $name)) -ne $list.sha256) { throw "Snapshot hash mismatch for $($list.name)" }
  }
  Copy-Item -LiteralPath $manifestPath -Destination (Join-Path $Snapshot 'manifest.json')
  Write-Host "[bug128] Snapshot of the downloaded lists (read only from $OwnerCache):"
  foreach ($list in $manifest.lists) { Write-Host "  $($list.name) $($list.version) $($list.sha256)" }
}

Set-Location -LiteralPath $Root
if (-not (Select-String -LiteralPath $VideoList -Pattern '^#\s*approved-by-owner:\s*\d{4}-\d{2}-\d{2}\s*$' -Quiet)) {
  Write-Host '[bug128] NOT RUN: the owner has not approved the video list.'
  exit 3
}
if (-not (Test-Path -LiteralPath $Electron)) { Write-Error 'Electron is not installed; run npm ci first.'; exit 3 }
if (-not $SkipBuild) {
  & npm run build | Out-Host
  if ($LASTEXITCODE -ne 0) { Write-Error 'Build failed.'; exit 3 }
}
Save-ListSnapshot
$commit = (& git rev-parse --short HEAD).Trim()
if (& git status --porcelain --untracked-files=no) { $commit += '+dirty' }
$runDir = Join-Path $Root ('test-results\bug128\' + (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd_HHmmss'))
New-Item -ItemType Directory -Force -Path $runDir | Out-Null

$plan = @(foreach ($variant in $Variants) { for ($i = 0; $i -lt $Repeat; $i++) { $variant } }) | Sort-Object { Get-Random }
Write-Host "[bug128] $($plan.Count) run(s) in random order: $($plan -join ' ')"
Write-Host '[bug128] A muted VOID HORIZON test window opens for each run. Please leave it alone; your own browser is not touched.'

$env:VOID_HORIZON_FILTER_CACHE = $Snapshot
$problems = 0
$signedInDir = $null
try {
  if ($SignedIn) {
    $signedInDir = Join-Path ([IO.Path]::GetTempPath()) ('void-horizon-bug128-signin-' + [guid]::NewGuid().ToString('N').Substring(0, 12))
    New-Item -ItemType Directory -Path $signedInDir | Out-Null
    Set-Content -LiteralPath (Join-Path $signedInDir 'bug128-signed-in-profile.json') -Value '{"purpose":"BUG-128 signed-in diagnostic profile; deleted by Invoke-Bug128Matrix.ps1"}' -Encoding ASCII
    Write-Host '[bug128] SIGN IN NOW: a test window opens on YouTube. Sign in there yourself (up to 10 minutes).'
    Write-Host '[bug128] This is a throwaway test profile, not your own; it is deleted when the matrix ends.'
    & $Electron $CanaryJs "--canary-profile=$signedInDir" '--signed-in-profile' '--sign-in' "--videos=$VideoList" "--out=$(Join-Path $runDir 'sign-in.json')" | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "Sign-in was not completed (exit $LASTEXITCODE); nothing was run." }
  }
  for ($n = 0; $n -lt $plan.Count; $n++) {
    $variant = $plan[$n]
    if ($n -gt 0) { Start-Sleep -Seconds 20 }
    $report = Join-Path $runDir ('{0:D2}_{1}.json' -f ($n + 1), $variant)
    if ($SignedIn) { $profileDir = $signedInDir; $profileArgs = @('--signed-in-profile') }
    else {
      $profileDir = Join-Path ([IO.Path]::GetTempPath()) ('void-horizon-youtube-canary-' + [guid]::NewGuid().ToString('N').Substring(0, 12))
      New-Item -ItemType Directory -Path $profileDir | Out-Null
      $profileArgs = @()
    }
    $before = @(Get-OwnerBrowser)
    Write-Host "[bug128] Run $($n + 1)/$($plan.Count): variant $variant"
    $code = 3
    try {
      & $Electron $CanaryJs "--canary-profile=$profileDir" "--videos=$VideoList" "--out=$report" "--mode=$($Mode.ToLower())" `
        '--lists=owner-cache' "--play-seconds=$PlaySeconds" '--label=automated' "--commit=$commit" "--variant=$variant" @profileArgs | Out-Host
      $code = $LASTEXITCODE
    } finally {
      if (-not $SignedIn) {
        $deleted = Remove-CanaryProfile $profileDir
        if (-not $deleted) { Write-Warning "[bug128] Delete the leftover throwaway profile manually: $profileDir"; $problems++ }
      }
    }
    $after = @(Get-OwnerBrowser)
    foreach ($process in $before) {
      if (-not ($after | Where-Object { $_.Id -eq $process.Id -and $_.Started -eq $process.Started })) {
        Write-Warning '[bug128] Your VOID HORIZON process list changed during the run; check it.'; $problems++
      }
    }
    if ($code -ne 0 -or -not (Test-Path -LiteralPath $report)) { Write-Warning "[bug128] Run $($n + 1) did not finish (exit $code)."; $problems++ }
  }
} finally {
  Remove-Item Env:\VOID_HORIZON_FILTER_CACHE -ErrorAction SilentlyContinue
  if ($signedInDir) {
    $deleted = Remove-CanaryProfile $signedInDir
    Write-Host "[bug128] Signed-in test profile deleted: $deleted"
    if (-not $deleted) { Write-Warning "[bug128] Delete the signed-in test profile manually: $signedInDir"; $problems++ }
  }
}

& node $SummaryJs "--dir=$runDir" | Out-Host
Write-Host "[bug128] Results: $runDir"
if ($problems) { Write-Warning "[bug128] $problems problem(s) recorded above."; exit 3 }
exit 0
