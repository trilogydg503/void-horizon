"""Require a trusted bootstrap verifier/key and a verified local manifest snapshot."""
from patchlib import already_applied, apply

already_applied('BUG-098 authenticated first install', [
    ('scripts/install-from-share.ps1', 'The signed manifest was verified with the release key pinned'),
    ('scripts/release-publish.mjs', 'Never execute an installer directly from the share.'),
    ('package.json', '"release:bootstrap"'),
])

apply('BUG-098 authenticated first install', [
    ('scripts/install-from-share.ps1',
     """# VOID HORIZON first install from the home update share (docs/UPDATES.md). Copied to the
# share root as install.ps1 by release:publish. On another device, from PowerShell
# (no administrator rights):
#   powershell -NoProfile -ExecutionPolicy Bypass -File "\\\\<build PC>\\VoidHorizonUpdates\\install.ps1"
#
# First-install limitation (BUG-098): this script does not verify Ed25519 signatures.
# The displayed fingerprint and hashes come from latest.json and do not authenticate it.
# Use only an independently trusted complete first-install source, including this script.
# After install, the app verifies updates with the key bundled in the trusted installation.
""",
     """# VOID HORIZON first install: run only from an independently authenticated bootstrap.
# Use trusted scripts/start-install.ps1 with the ZIP SHA-256 obtained separately from
# the build PC. Never execute scripts directly from the untrusted update share.
# The bootstrap includes hash-pinned portable Node, this installer, the reviewed
# verifier/parser and release public key. No Node installation is required.
# Ed25519 verification precedes parsing or any installation changes.
"""),
    ('scripts/install-from-share.ps1', '[string]$Share = $PSScriptRoot,', '[Parameter(Mandatory = $true)][string]$Share,'),
    ('scripts/install-from-share.ps1',
     """$latestPath = Join-Path $shareRoot 'latest.json'
$latestInfo = Get-Item -LiteralPath $latestPath
if ($latestInfo.Length -gt 1MB) { throw 'latest.json is too large; refusing it.' }
$strict = New-Object Text.UTF8Encoding($false, $true)
$manifest = $strict.GetString([IO.File]::ReadAllBytes($latestPath)) | ConvertFrom-Json
""",
     """$node = Join-Path $PSScriptRoot 'node.exe'
$verifier = Join-Path $PSScriptRoot 'verify-install.mjs'
foreach ($required in @($node, $verifier, (Join-Path $PSScriptRoot 'manifest.cjs'), (Join-Path $PSScriptRoot 'release-public-key.pem'))) {
    if (-not (Test-Path -LiteralPath $required -PathType Leaf)) { throw 'Run install.ps1 from an independently authenticated install-bootstrap ZIP, not from the share or source folder.' }
}
$verifyWork = Join-Path ([IO.Path]::GetTempPath()) ('vh-install-verify-' + [guid]::NewGuid().ToString('N'))
[IO.Directory]::CreateDirectory($verifyWork) | Out-Null
try {
    $snapshot = Join-Path $verifyWork 'verified.json'
    $verifyArgs = @($verifier, $shareRoot, $snapshot) | ForEach-Object { '"' + $_ + '"' }
    $verifyProcess = Start-Process -FilePath $node -ArgumentList $verifyArgs -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $verifyWork 'stdout.txt') -RedirectStandardError (Join-Path $verifyWork 'stderr.txt')
    $null = $verifyProcess.Handle
    if (-not $verifyProcess.WaitForExit(45000)) { $verifyProcess.Kill(); $verifyProcess.WaitForExit(); throw 'First-install verification timed out; nothing was installed.' }
    if ($verifyProcess.ExitCode -ne 0) { throw ([IO.File]::ReadAllText((Join-Path $verifyWork 'stderr.txt'))) }
    if ((Get-Item -LiteralPath $snapshot).Length -gt 1MB) { throw 'Verified manifest snapshot exceeds 1 MiB.' }
    $strict = New-Object Text.UTF8Encoding($false, $true)
    $manifest = $strict.GetString([IO.File]::ReadAllBytes($snapshot)) | ConvertFrom-Json
} finally {
    $tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\\') + '\\'
    $verifyFull = [IO.Path]::GetFullPath($verifyWork)
    if ($verifyFull.StartsWith($tempRoot, [StringComparison]::OrdinalIgnoreCase) -and (Split-Path -Leaf $verifyFull) -match '^vh-install-verify-[0-9a-f]{32}$') { Remove-Item -LiteralPath $verifyFull -Recurse -Force }
}
"""),
    ('scripts/install-from-share.ps1',
     "Write-Host 'First-install limitation: this script does not verify release signatures. The displayed fingerprint alone does not authenticate these files. Use only a trusted complete install source (BUG-098).'",
     "Write-Host 'The signed manifest was verified with the release key pinned in this authenticated bootstrap.'"),
    ('scripts/release-publish.mjs',
     "if (fs.existsSync(install)) fs.copyFileSync(install, path.join(share, 'install.ps1'));",
     "if (fs.existsSync(install)) fs.writeFileSync(path.join(share, 'install.ps1'), \"throw 'Use an independently authenticated install-bootstrap ZIP and the trusted start-install.ps1. Never execute an installer directly from the share.'\\r\\n\");"),
    ('package.json', '    "release:keygen":', '    "release:bootstrap": "npm run build && node scripts/release-bootstrap.mjs",\n    "release:keygen":'),
])
