"""Pin Electron 45.6.2 (latest stable; released 2026-12-08, npm `latest`). Chromium 156.0.8078.129 and Node.js 24.23.0
unchanged; V8 15.6.75.95. Fixes: Windows child console processes spawned from a detached Electron app ignored Ctrl+C
(#56198); slow loading of scripts from the V8 code cache (#56248). No CVE IDs, security section or breaking changes
listed (releases.electronjs.org).

Run: python "tools\\patches\\electron_45_6_2.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_6_2', [
    ('package.json', '    "electron": "45.6.1",', '    "electron": "45.6.2",'),
])
