# Read-only (BUG-058): list Windows Defender Firewall rules whose program path names
# VOID HORIZON or Electron. Changes nothing; no administrator rights needed.
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\firewall-rules.ps1
$ErrorActionPreference = 'Stop'
$filters = @(Get-NetFirewallApplicationFilter | Where-Object { $_.Program -match 'void horizon|electron' })
"Firewall rules for VOID HORIZON / Electron executables: $($filters.Count)"
$rows = foreach ($filter in $filters) {
    $rule = $filter | Get-NetFirewallRule
    [pscustomobject]@{
        Name = $rule.DisplayName
        Direction = $rule.Direction
        Action = $rule.Action
        Profile = $rule.Profile
        Protocol = ($rule | Get-NetFirewallPortFilter).Protocol
        Program = $filter.Program
    }
}
$rows | Sort-Object Program, Protocol | Format-Table -AutoSize | Out-String -Width 400
