"""Set app version 0.1.31 (Electron 45.8.0). 0.1.30 was published on 2026-12-13. The lockfile is then updated by npm
itself.

Run: python "tools\\patches\\release_0_1_31_version.py"  (idempotent)
Then: npm install --package-lock-only --ignore-scripts
"""
from patchlib import apply

apply('release_0_1_31_version', [
    ('package.json', '  "version": "0.1.30",', '  "version": "0.1.31",'),
])
