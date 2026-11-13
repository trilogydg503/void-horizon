"""Pin Electron 45.3.2 (latest stable, GitHub release 2026-11-13 00:47 UTC: Chromium 156.0.8078.100, Node 24.22.2;
fixes a browser-process crash when DevTools Fetch interception resumed a paused response, canvas font / document.fonts.check()
rejecting leading whitespace, cookies set shortly before quit sometimes not saved; upstream ANGLE/Chromium/Dawn/Skia/V8
backports). Includes 45.3.1: stopped trusting eMudhra's revoked RSA intermediates; macOS notification observer leak.
npm then updates the lockfile.

Run: python "tools\\patches\\electron_45_3_2.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_3_2', [
    ('package.json', '    "electron": "45.3.0",', '    "electron": "45.3.2",'),
])
