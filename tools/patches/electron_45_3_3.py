"""Pin Electron 45.3.3 (latest stable, GitHub release 2026-11-14 20:52, page time zone not shown: updates Node.js to
v24.22.3; fixes a race where a DevTools extension's devtools_page could run before chrome.devtools was available. No
Chromium version or CVEs listed). npm then updates the lockfile.

Run: python "tools\\patches\\electron_45_3_3.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_3_3', [
    ('package.json', '    "electron": "45.3.2",', '    "electron": "45.3.3",'),
])
