"""Pin Electron 45.8.2 (latest stable; npm `latest`, published 2026-12-18T04:13Z = 2026-12-17 20:13 local).
Skips nothing we ship: 45.8.1 (npm 2026-12-17T04:34Z) updated Chromium to 156.0.8078.157 (#56364); 45.8.2 updated
Chromium to 156.0.8078.159 (#56390). From 45.8.0 (Chromium 156.0.8078.149). Node.js not stated in either release, so
expected unchanged (24.24.0); verified from the installed runtime. No CVE IDs, security section or breaking changes
listed (GitHub release notes). Owner: "add in the electro engine update with 0.1.32 releas" (2026-12-17).

Run: python "tools\\patches\\electron_45_8_2.py"  (idempotent)
Then: npm install --package-lock-only --ignore-scripts
"""
from patchlib import apply

apply('electron_45_8_2', [
    ('package.json', '    "electron": "45.8.0",', '    "electron": "45.8.2",'),
])
