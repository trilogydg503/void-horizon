"""Pin Electron 45.4.1 (latest stable; GitHub release 2026-11-19 01:24 UTC, npm 2026-11-19 02:04 UTC). One listed item,
under Other Changes: "Backported fixes from upstream ANGLE, Chromium, Dawn, FFmpeg, PDFium and V8." (#55907). No features,
no fixes, no CVE IDs listed. Chromium 156.0.8078.100 and Node.js 24.22.3, the same as 45.3.4 (releases.electronjs.org).
45.4.0 exists only as a GitHub tag with no release notes and is not on npm.

Run: python "tools\\patches\\electron_45_4_1.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_4_1', [
    ('package.json', '    "electron": "45.3.4",', '    "electron": "45.4.1",'),
])
