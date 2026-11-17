"""Pin Electron 45.3.4 (latest stable; GitHub release 2026-11-17 18:58, npm 2026-11-17 19:08 UTC). One listed fix:
"Fixed a leak where right-clicked elements stayed alive after removal" (#55503). No Chromium, Node.js, V8 or CVE entries
listed. npm then updates the lockfile.

Run: python "tools\\patches\\electron_45_3_4.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_3_4', [
    ('package.json', '    "electron": "45.3.3",', '    "electron": "45.3.4",'),
])
