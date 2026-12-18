<#
.SYNOPSIS
  Back up the VOID HORIZON Git repository to a new dated folder (default: D:\Void Horizon Backup).

.DESCRIPTION
  Makes the same three things the hand-made backups had:
    void-horizon.bundle  every branch and tag in one file (git bundle --all), verified
    repo\                a clone of that bundle with the source files checked out (main),
                         line endings exactly as in the repository (core.autocrlf false)
    RESTORE.txt          how to restore, and what is NOT in the backup

  It never changes the repository and never deletes or replaces an older backup. It builds into
  "<stamp>.partial" and renames that to "<stamp>" only after every check passes. If a check fails,
  it removes only the .partial folder it made in this run and exits 1.

  Only committed work is backed up. With uncommitted changes it stops, unless -AllowDirty is given
  (the uncommitted changes are then still NOT in the backup, and RESTORE.txt says so).

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\backup\Backup-Repo.ps1"

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\backup\Backup-Repo.ps1" -Destination "E:\Void Horizon Backup"
#>
[CmdletBinding()]
param(
    [string]$Destination = 'D:\Void Horizon Backup',
    [string]$Repo = '',
    [switch]$AllowDirty
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2
# Windows PowerShell 5.1 leaves $PSScriptRoot empty in parameter defaults, so resolve the default here.
if (-not $Repo) { $Repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path }

function Fail([string]$message) {
    Write-Host "BACKUP FAILED: $message" -ForegroundColor Red
    if ($script:partial -and (Test-Path -LiteralPath $script:partial)) {
        Remove-Item -LiteralPath $script:partial -Recurse -Force
        Write-Host "Removed the unfinished folder $script:partial"
    }
    exit 1
}

function Invoke-Git {
    # Runs git with the given arguments; returns its output lines; fails the backup on a non-zero exit.
    # Git writes progress to stderr; Windows PowerShell 5.1 would turn that into a terminating error under 'Stop'.
    param([Parameter(Mandatory = $true)][string[]]$Arguments)
    $ErrorActionPreference = 'Continue'
    $output = & git @Arguments 2>&1
    if ($LASTEXITCODE -ne 0) { Fail ("git " + ($Arguments -join ' ') + " exited $LASTEXITCODE`n" + ($output -join "`n")) }
    return @($output | ForEach-Object { "$_" })
}

$script:partial = $null

# --- Source repository -------------------------------------------------------------------------
if (-not (Test-Path -LiteralPath (Join-Path $Repo '.git'))) { Fail "no Git repository at $Repo" }
$top = @(Invoke-Git @('-C', $Repo, 'rev-parse', '--show-toplevel'))[0]
$branch = @(Invoke-Git @('-C', $Repo, 'branch', '--show-current'))[0]
$headCommit = @(Invoke-Git @('-C', $Repo, 'rev-parse', 'HEAD'))[0]
$mainCommit = @(Invoke-Git @('-C', $Repo, 'rev-parse', '--verify', 'refs/heads/main'))[0]
$headLine = @(Invoke-Git @('-C', $Repo, 'log', '-1', '--format=%h %s', 'main'))[0]
$dirty = @(Invoke-Git @('-C', $Repo, 'status', '--porcelain') | Where-Object { $_ -ne '' })
$refs = @(Invoke-Git @('-C', $Repo, 'for-each-ref', '--format=%(objectname) %(refname)', 'refs/heads', 'refs/tags') | Where-Object { $_ -ne '' })

Write-Host "Repository: $top"
Write-Host "Checked out: $branch at $($headCommit.Substring(0, 7)); main at $headLine"
Write-Host "Branches and tags: $($refs.Count)"
if ($dirty.Count -gt 0) {
    Write-Host "Uncommitted changes ($($dirty.Count) paths) are NOT included in a backup:" -ForegroundColor Yellow
    $dirty | Select-Object -First 10 | ForEach-Object { Write-Host "  $_" }
    if (-not $AllowDirty) { Fail 'commit first, or run again with -AllowDirty to back up only what is committed' }
}

# --- Destination -------------------------------------------------------------------------------
$root = [IO.Path]::GetPathRoot($Destination)
if (-not $root -or -not (Test-Path -LiteralPath $root)) { Fail "drive $root is not available (is the backup drive plugged in?)" }
if (-not (Test-Path -LiteralPath $Destination)) { New-Item -ItemType Directory -Path $Destination | Out-Null }
$stamp = Get-Date -Format 'yyyy-MM-dd-HHmm'
$final = Join-Path $Destination $stamp
$script:partial = "$final.partial"
if ((Test-Path -LiteralPath $final) -or (Test-Path -LiteralPath $script:partial)) {
    $script:partial = $null
    Fail "$final already exists; wait a minute and run again (older backups are never replaced)"
}
New-Item -ItemType Directory -Path $script:partial | Out-Null
Write-Host "Building: $script:partial"

# --- Bundle ------------------------------------------------------------------------------------
$bundle = Join-Path $script:partial 'void-horizon.bundle'
Invoke-Git @('-C', $Repo, 'bundle', 'create', $bundle, '--all') | Out-Null
Invoke-Git @('bundle', 'verify', $bundle) | Out-Null
$bundleHeads = @(Invoke-Git @('bundle', 'list-heads', $bundle) | Where-Object { $_ -match ' refs/(heads|tags)/' })
$missing = @($refs | Where-Object { $bundleHeads -notcontains $_ })
if ($missing.Count -gt 0) { Fail ("the bundle is missing refs:`n" + ($missing -join "`n")) }
Write-Host "PASS bundle verified; all $($refs.Count) branches and tags at the same commits"

# --- Clone with source files -------------------------------------------------------------------
$clone = Join-Path $script:partial 'repo'
Invoke-Git @('-c', 'core.autocrlf=false', 'clone', '--quiet', '--config', 'core.autocrlf=false', '-b', 'main', $bundle, $clone) | Out-Null
$cloneMain = @(Invoke-Git @('-C', $clone, 'rev-parse', 'HEAD'))[0]
if ($cloneMain -ne $mainCommit) { Fail "clone is at $cloneMain, main is at $mainCommit" }
$cloneDirty = @(Invoke-Git @('-C', $clone, 'status', '--porcelain') | Where-Object { $_ -ne '' })
if ($cloneDirty.Count -gt 0) { Fail ("the clone's files do not match its commit:`n" + ($cloneDirty -join "`n")) }
$cloneRefs = @(Invoke-Git @('-C', $clone, 'for-each-ref', '--format=%(refname)', 'refs/remotes/origin', 'refs/tags') | Where-Object { $_ -notmatch '/HEAD$' })
Write-Host "PASS clone checked out main at $($mainCommit.Substring(0, 7)) with clean files; $($cloneRefs.Count) branches and tags reachable"

# Spot check: a tracked file in the clone is byte-identical to the committed blob.
$probe = 'package.json'
$blob = @(Invoke-Git @('-C', $Repo, 'rev-parse', "main:$probe"))[0]
$cloneBlob = @(Invoke-Git @('-C', $clone, 'hash-object', '--no-filters', $probe))[0]
if ($blob -ne $cloneBlob) { Fail "$probe in the clone differs from the committed file (line endings?)" }
Write-Host "PASS $probe in the clone is byte-identical to the committed file"

# --- RESTORE.txt -------------------------------------------------------------------------------
$lines = @(
    "VOID HORIZON BACKUP, made $(Get-Date -Format 'yyyy-MM-dd HH:mm') by tools\backup\Backup-Repo.ps1",
    "main at $headLine; $($refs.Count) branches and tags.",
    '',
    'void-horizon.bundle  whole Git history, every branch and tag, in one file',
    'repo\                the same repository with its source files (main), ready to copy back',
    '',
    'To restore (PowerShell), either copy repo\ to "C:\Void Horizon", or:',
    '  git clone --config core.autocrlf=false -b main "void-horizon.bundle" "C:\Void Horizon"',
    'Then, inside C:\Void Horizon:',
    '  git config --local user.name and user.email as shown in AGENTS.md',
    '  npm ci',
    '  npm run build',
    '',
    'NOT in this backup:',
    '- the release signing key (%APPDATA%\VOID HORIZON Release Signing). Without it, updates',
    '  cannot be signed for the PCs. Back it up separately, and keep its passphrase.',
    '- browser profiles (bookmarks, history, settings)',
    '- node_modules, out (npm ci and npm run build recreate them)',
    '- release packages, test-results and .claude worktree folders (their committed branches ARE included)',
    '- anything not committed (uncommitted changes, including in worktrees)'
)
if ($dirty.Count -gt 0) {
    $lines += "- at backup time the checkout had $($dirty.Count) uncommitted paths; they are not here"
}
[IO.File]::WriteAllLines((Join-Path $script:partial 'RESTORE.txt'), [string[]]$lines, (New-Object Text.UTF8Encoding($false)))

# --- Finish ------------------------------------------------------------------------------------
Rename-Item -LiteralPath $script:partial -NewName $stamp
$script:partial = $null
$size = (Get-Item -LiteralPath (Join-Path $final 'void-horizon.bundle')).Length
Write-Host ''
Write-Host "BACKUP DONE: $final" -ForegroundColor Green
Write-Host ("  void-horizon.bundle {0:N1} MiB, repo\, RESTORE.txt" -f ($size / 1MB))
Write-Host "  main at $headLine"
Write-Host '  Older backups were not touched. The release signing key is NOT included.'
exit 0
