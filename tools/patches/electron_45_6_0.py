"""Pin Electron 45.6.0 (latest stable; released 2026-12-01, npm `latest`). Chromium 156.0.8078.109 -> 156.0.8078.114
(#56062); Node.js 24.22.3 -> 24.23.0 (#56130); V8 15.6.75.63; upstream zstd fix backported (#56134). Fixes:
<webview>, DevTools and dialogs using a moved WebContentsView's old window (#56114; VOID HORIZON never moves a view
between windows); dangling pointer releasing a shared texture (#56054); black menu-bar access-key underlines in dark
mode on Windows (#56044); renderer Node.js timers stopping after a reload (#56110; website views have no Node).
No security section or CVE IDs listed (releases.electronjs.org). Nothing touches serial, permissions, sessions,
webRequest, downloads or clipboard.

Run: python "tools\\patches\\electron_45_6_0.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_6_0', [
    ('package.json', '    "electron": "45.5.0",', '    "electron": "45.6.0",'),
])
