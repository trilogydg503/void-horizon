"""Pin Electron 45.7.0 (latest stable; released 2026-12-09, npm `latest`). Chromium 156.0.8078.129 and Node.js 24.23.0
unchanged; V8 15.6.75.95. Backported fixes from upstream ANGLE, Chromium, Dawn, icu, Skia, V8 and WebRTC (#56260).
No CVE IDs, security section or breaking changes listed (GitHub release notes).

Run: python "tools\\patches\\electron_45_7_0.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_7_0', [
    ('package.json', '    "electron": "45.6.2",', '    "electron": "45.7.0",'),
])
