# TRUSTED STARTER: obtain this script from the trusted build PC/repository, not the share.
# The archive may come from an untrusted share. Get its SHA-256 independently from the
# build PC's release:bootstrap output. A checksum next to the archive is not a trust root.
param(
    [Parameter(Mandatory = $true)][string]$Archive,
    [Parameter(Mandatory = $true)][ValidatePattern('^[0-9a-fA-F]{64}$')][string]$Sha256,
    # Default: a new folder under %LOCALAPPDATA%, so a double-click kit launcher needs no path.
    [string]$Destination = (Join-Path $env:LOCALAPPDATA ('VoidHorizonBootstrap-' + [guid]::NewGuid().ToString('N'))),
    [string]$Share,
    # Recorded for later update checks (default: -Share); see install.ps1 (BUG-105).
    [string]$UpdateShare,
    [switch]$ExtractOnly,
    # Run the authenticated bootstrap's uninstall.ps1 instead of installing (the kit's "Uninstall VOID HORIZON.cmd").
    [switch]$Uninstall
)
$ErrorActionPreference = 'Stop'
# Relative to the PowerShell location; .NET's process directory can differ (BUG-102).
$Destination = [IO.Path]::GetFullPath($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination))
if (-not [IO.Path]::IsPathRooted($Destination) -or $Destination.StartsWith('\\') -or (Test-Path -LiteralPath $Destination)) {
    throw 'Choose a new local destination folder; existing paths are never replaced.'
}
if ($ExtractOnly -and $Uninstall) { throw 'Use -ExtractOnly or -Uninstall, not both.' }
if (-not $ExtractOnly -and -not $Uninstall -and [string]::IsNullOrWhiteSpace($Share)) { throw 'Give the update -Share, or use -ExtractOnly to inspect the authenticated bootstrap.' }
$work = Join-Path ([IO.Path]::GetTempPath()) ('vh-bootstrap-' + [guid]::NewGuid().ToString('N'))
[IO.Directory]::CreateDirectory($work) | Out-Null
$inputFile = $null; $outputFile = $null
try {
    # Copy as bounded data first: a remote file/server can change during a hash read.
    $localZip = Join-Path $work 'bootstrap.zip'
    $inputFile = [IO.File]::Open((Resolve-Path -LiteralPath $Archive).ProviderPath, 'Open', 'Read', 'Read')
    if ($inputFile.Length -gt 128MB) { throw 'Bootstrap archive exceeds 128 MiB.' }
    $outputFile = [IO.File]::Open($localZip, 'CreateNew', 'Write', 'None')
    $buffer = New-Object byte[] 65536; $total = [long]0
    while (($count = $inputFile.Read($buffer, 0, $buffer.Length)) -gt 0) {
        $total += $count; if ($total -gt 128MB) { throw 'Bootstrap archive exceeds 128 MiB.' }
        $outputFile.Write($buffer, 0, $count)
    }
    $outputFile.Dispose(); $outputFile = $null
    $inputFile.Dispose(); $inputFile = $null
    $hash = [Security.Cryptography.SHA256]::Create()
    $stream = [IO.File]::OpenRead($localZip)
    try { $actual = [BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-', '') }
    finally { $stream.Dispose(); $hash.Dispose() }
    if ($actual -ine $Sha256) { throw 'Bootstrap SHA-256 does not match the independently trusted value. Nothing was extracted or executed.' }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $payload = Join-Path $work 'payload'
    [IO.Compression.ZipFile]::ExtractToDirectory($localZip, $payload)
    if (-not (Test-Path -LiteralPath (Join-Path $payload 'install.ps1') -PathType Leaf)) { throw 'Bootstrap has no installer.' }
    if ($Uninstall -and -not (Test-Path -LiteralPath (Join-Path $payload 'uninstall.ps1') -PathType Leaf)) { throw 'This bootstrap has no uninstaller; make a new install kit on the build PC.' }
    [IO.Directory]::Move($payload, $Destination)
} finally {
    if ($null -ne $outputFile) { $outputFile.Dispose() }
    if ($null -ne $inputFile) { $inputFile.Dispose() }
    # Exact freshly created work directory under TEMP; never the chosen destination.
    $tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
    $workFull = [IO.Path]::GetFullPath($work)
    if ($workFull.StartsWith($tempRoot, [StringComparison]::OrdinalIgnoreCase) -and (Split-Path -Leaf $workFull) -match '^vh-bootstrap-[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $workFull -Recurse -Force
    }
}
Write-Host "Authenticated bootstrap extracted to $Destination"
if ($Uninstall) {
    & (Join-Path $Destination 'uninstall.ps1')
    exit $LASTEXITCODE
}
if (-not $ExtractOnly) {
    $installArgs = @{ Share = $Share }
    if ($UpdateShare) { $installArgs.UpdateShare = $UpdateShare }
    & (Join-Path $Destination 'install.ps1') @installArgs
}
