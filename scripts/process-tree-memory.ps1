# Aggregate memory of one electron.exe process tree (the app's main process and its
# renderer/GPU/utility children). Used by the startup benchmark; prints one JSON line.
# Reads process information only; changes nothing.
param([Parameter(Mandatory = $true)][int]$RootId)

$ErrorActionPreference = 'Stop'
$all = @(Get-CimInstance -ClassName Win32_Process -Filter "Name='electron.exe'")
$ids = New-Object 'System.Collections.Generic.HashSet[int]'
[void]$ids.Add($RootId)
do {
  $added = $false
  foreach ($process in $all) {
    if ($ids.Contains([int]$process.ParentProcessId) -and $ids.Add([int]$process.ProcessId)) { $added = $true }
  }
} while ($added)
$tree = @($all | Where-Object { $ids.Contains([int]$_.ProcessId) })
if ($tree.Count -eq 0) { throw "Process $RootId is not running" }
[pscustomobject]@{
  processes       = $tree.Count
  workingSetBytes = [int64]($tree | Measure-Object -Property WorkingSetSize -Sum).Sum
  privateBytes    = [int64]($tree | Measure-Object -Property PrivatePageCount -Sum).Sum
} | ConvertTo-Json -Compress
