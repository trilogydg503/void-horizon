"""Pin Electron 45.6.1 (latest stable; released 2026-12-03, npm `latest`). Chromium 156.0.8078.114 -> 156.0.8078.129
(#56144); backported fixes from upstream ANGLE, Chromium, Dawn, dxc, leveldb, Skia and V8 (#56151). Node.js 24.23.0
unchanged; V8 15.6.75.95. No CVE IDs, security section or breaking changes listed (releases.electronjs.org).

Run: python "tools\\patches\\electron_45_6_1.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_6_1', [
    ('package.json', '    "electron": "45.6.0",', '    "electron": "45.6.1",'),
])
