"""Pin Electron 45.8.0 (latest stable; released 2026-12-16, npm `latest`). Chromium 156.0.8078.129 -> 156.0.8078.149
(#56334) and Node.js 24.23.0 -> 24.24.0 (#56333); backported fixes from upstream ANGLE, Chromium, Dawn, PDFium, Skia
and V8 (#56355); Linux child_process.fork() crash reports (#56303). No CVE IDs, security section or breaking changes
listed (GitHub release notes). Owner: include it in 0.1.31 (2026-12-16).

Run: python "tools\\patches\\electron_45_8_0.py"  (idempotent)
Then: npm install --package-lock-only --ignore-scripts
"""
from patchlib import apply

apply('electron_45_8_0', [
    ('package.json', '    "electron": "45.7.0",', '    "electron": "45.8.0",'),
])
