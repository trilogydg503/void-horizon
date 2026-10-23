# Only real Windows common dialogs belonging to the supplied fixture PID.
param(
  [Parameter(Mandatory = $true)][int]$FixtureId,
  [Parameter(Mandatory = $true)][string]$Target,
  [Parameter(Mandatory = $true)][ValidateSet('replace', 'decline')][string]$Choice
)
$ErrorActionPreference = 'Stop'
$resolvedTarget = [IO.Path]::GetFullPath($Target)
$fixtureRoot = Split-Path -Parent $resolvedTarget
$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
if (-not $fixtureRoot.StartsWith($tempRoot, [StringComparison]::OrdinalIgnoreCase) -or
    (Split-Path -Leaf $fixtureRoot) -notlike 'void-horizon-gates-*' -or
    -not (Test-Path -LiteralPath (Join-Path $fixtureRoot '.fixture')) -or
    -not (Test-Path -LiteralPath $resolvedTarget -PathType Leaf)) {
  throw 'Only an existing file in this marked disposable fixture may be selected.'
}
Get-Process -Id $FixtureId -ErrorAction Stop | Out-Null
Add-Type -Path (Join-Path $PSScriptRoot 'DialogWindows.cs')
$deadline = [DateTime]::UtcNow.AddSeconds(35)
function Wait-Control([int]$controlId, [string]$className = 'Button') {
  do {
    $handle = [VoidHorizon.Gates.DialogWindows]::Control($FixtureId, $controlId, $className)
    if ($handle -ne [IntPtr]::Zero) { return $handle }
    if ([DateTime]::UtcNow -ge $deadline) {
      Write-Host ([VoidHorizon.Gates.DialogWindows]::Describe($FixtureId))
      throw "Fixture dialog control $controlId/$className timed out."
    }
    Start-Sleep -Milliseconds 100
  } while ($true)
}
function Click-Control([IntPtr]$handle) {
  # Queue BM_CLICK so Save cannot block this helper while opening the confirmation.
  if (-not [VoidHorizon.Gates.DialogWindows]::Click($FixtureId, $handle)) {
    throw 'Cannot click this fixture-owned native button.'
  }
}
$filename = Wait-Control 1001 'Edit'
if (-not [VoidHorizon.Gates.DialogWindows]::SetFilename($FixtureId, $filename, $resolvedTarget)) {
  throw 'Could not set the disposable filename in the fixture Save dialog.'
}
Click-Control (Wait-Control 1)
# The current Windows 11 task-dialog Yes/No buttons have ID 0. Match the pair
# inside one fixture-owned common dialog. This driver requires English Windows.
do {
  $confirm = [VoidHorizon.Gates.DialogWindows]::Confirmation($FixtureId, $Choice -eq 'replace')
  if ($confirm -ne [IntPtr]::Zero) { break }
  if ([DateTime]::UtcNow -ge $deadline) { throw 'Native English overwrite confirmation did not appear.' }
  Start-Sleep -Milliseconds 100
} while ($true)
if ($Choice -eq 'replace') {
  Click-Control $confirm
  Write-Output 'NATIVE_OVERWRITE_CONFIRMED'
} else {
  Click-Control $confirm
  while ([VoidHorizon.Gates.DialogWindows]::Confirmation($FixtureId, $true) -ne [IntPtr]::Zero) {
    if ([DateTime]::UtcNow -ge $deadline) { throw 'Overwrite prompt did not close after No.' }
    Start-Sleep -Milliseconds 100
  }
  # No returns to the Save dialog. Cancel that dialog explicitly.
  Wait-Control 1001 'Edit' | Out-Null
  Click-Control (Wait-Control 2)
  Write-Output 'NATIVE_OVERWRITE_DECLINED'
}
