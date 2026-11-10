"""Pin Electron 45.2.3 (latest stable, published 2026-11-04: upstream ANGLE/Chromium/Dawn/FFmpeg/minigbm/PDFium/
Skia/V8 backports; Chromium 156.0.8078.80 and Node 24.22.2 unchanged from 45.2.2). npm then updates the lockfile.

Run: python "tools\\patches\\electron_45_2_3.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_2_3', [
    ('package.json', '    "electron": "45.2.2",', '    "electron": "45.2.3",'),
])
