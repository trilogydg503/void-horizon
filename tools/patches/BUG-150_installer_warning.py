"""BUG-150: on a PC with Windows Smart App Control on, the install succeeded and Windows then blocked the unsigned
browser from starting. The installer now says so before installing and asks, with No as the default.

Run: python "tools\\patches\\BUG-150_installer_warning.py"  (idempotent)
"""
from patchlib import apply

apply('BUG-150_installer_warning', [
    ('scripts/install-from-share.ps1',
     "if (-not (Ask 'Install VOID HORIZON?' $true)) { Write-Host 'Nothing was installed.'; return }\n",
     "# BUG-150: Smart App Control blocks programs without a Windows code-signing certificate, and this browser has none\n"
     "# (the Ed25519 release signature is ours, not Windows'). Read only; 1 = on, 2 = evaluation, 0 or absent = off.\n"
     "$smartAppControl = (Get-ItemProperty -LiteralPath 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\CI\\Policy' -ErrorAction SilentlyContinue).VerifiedAndReputablePolicyState\n"
     "if ($smartAppControl -eq 1) {\n"
     "    Write-Host ''\n"
     "    Write-Host 'WARNING: Smart App Control is ON on this PC.' -ForegroundColor Yellow\n"
     "    Write-Host 'Windows will most likely block VOID HORIZON from starting, because it has no Windows code-signing certificate.'\n"
     "    Write-Host 'Smart App Control has no exception for a single app. The setting is in Windows Security, App & browser control.'\n"
     "    Write-Host 'Turning it off lowers protection for the whole PC, and Windows may not let you turn it back on.'\n"
     "    Write-Host ''\n"
     "    $goAhead = Ask 'Install VOID HORIZON anyway?' $false\n"
     "} else {\n"
     "    if ($smartAppControl -eq 2) {\n"
     "        Write-Host 'Note: Smart App Control is being evaluated by Windows on this PC. If Windows turns it on later, it will most likely block VOID HORIZON.'\n"
     "    }\n"
     "    $goAhead = Ask 'Install VOID HORIZON?' $true\n"
     "}\n"
     "if (-not $goAhead) { Write-Host 'Nothing was installed.'; return }\n"),
])
