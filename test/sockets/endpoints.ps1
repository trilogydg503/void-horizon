param(
    [Parameter(Mandatory = $true)][ValidateRange(1, 2147483647)][int]$RootId
)
# Read-only: TCP listeners and UDP endpoints owned by one fixture browser's process tree.
# Descendants must share the root's image name, so a reused parent PID cannot pull in
# an unrelated process. Prints one compact JSON object; changes nothing.
$ErrorActionPreference = 'Stop'
$root = Get-CimInstance Win32_Process -Filter "ProcessId = $RootId"
if ($null -eq $root) { throw 'Fixture browser process is not running.' }
$processes = @(Get-CimInstance Win32_Process -Filter "Name = '$($root.Name.Replace("'", "''"))'")
$tree = New-Object 'System.Collections.Generic.HashSet[int]'
[void]$tree.Add($RootId)
do {
    $added = $false
    foreach ($process in $processes) {
        if ($tree.Contains([int]$process.ParentProcessId) -and $tree.Add([int]$process.ProcessId)) { $added = $true }
    }
} while ($added)

$endpoints = New-Object 'System.Collections.Generic.List[object]'
foreach ($connection in @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue)) {
    if ($tree.Contains([int]$connection.OwningProcess)) {
        $endpoints.Add([pscustomobject]@{ protocol = 'tcp'; address = $connection.LocalAddress; port = $connection.LocalPort; pid = $connection.OwningProcess })
    }
}
foreach ($endpoint in @(Get-NetUDPEndpoint -ErrorAction SilentlyContinue)) {
    if ($tree.Contains([int]$endpoint.OwningProcess)) {
        $endpoints.Add([pscustomobject]@{ protocol = 'udp'; address = $endpoint.LocalAddress; port = $endpoint.LocalPort; pid = $endpoint.OwningProcess })
    }
}
[pscustomobject]@{ processes = $tree.Count; endpoints = $endpoints.ToArray() } | ConvertTo-Json -Depth 4 -Compress
