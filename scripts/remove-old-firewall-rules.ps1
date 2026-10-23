# BUG-058 cleanup: remove Windows Defender Firewall rules whose program lives inside
# this project folder (left by "Allow" clicks on pre-fix test builds). Rules for any
# other program are never touched. VOID HORIZON itself never changes firewall settings.
#
# Preview (no administrator rights needed, changes nothing):
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\remove-old-firewall-rules.ps1
# Remove (run from an administrator Terminal, after reviewing the preview):
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\remove-old-firewall-rules.ps1 -Remove
param([switch]$Remove)
$ErrorActionPreference = 'Stop'

$project = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\') + '\'
$filters = @(Get-NetFirewallApplicationFilter | Where-Object {
    $_.Program -and $_.Program.StartsWith($project, [StringComparison]::OrdinalIgnoreCase)
})
$rules = @($filters | Get-NetFirewallRule)
"Project folder: $project"
"Firewall rules for programs inside it: $($rules.Count)"
foreach ($filter in $filters) {
    $rule = $filter | Get-NetFirewallRule
    "  {0} | {1} {2} | {3} | {4}" -f $rule.DisplayName, $rule.Direction, $rule.Action, $rule.Profile, $filter.Program
}
if (-not $Remove) { "Preview only. Rerun with -Remove from an administrator Terminal to delete these rules."; return }
if ($rules.Count -eq 0) { "Nothing to remove."; return }

$identity = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $identity.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Removing firewall rules needs an administrator Terminal (Start, right-click Terminal, Run as administrator).'
}
$rules | Remove-NetFirewallRule
$left = @(Get-NetFirewallApplicationFilter | Where-Object {
    $_.Program -and $_.Program.StartsWith($project, [StringComparison]::OrdinalIgnoreCase)
})
"Removed $($rules.Count) rule(s). Remaining for this folder: $($left.Count)"
