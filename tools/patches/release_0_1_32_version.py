"""Set app version 0.1.32 (Electron 45.8.2). 0.1.31 was published on 2026-12-16. The lockfile is then updated by npm
itself.

Run: python "tools\\patches\\release_0_1_32_version.py"  (idempotent)
Then: npm install --package-lock-only --ignore-scripts
"""
from patchlib import apply

apply('release_0_1_32_version', [
    ('package.json', '  "version": "0.1.31",', '  "version": "0.1.32",'),
])
