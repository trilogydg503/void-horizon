"""Set app version 0.1.30 (Electron 45.7.0). 0.1.29 was published on 2026-12-08. The lockfile is then updated by npm
itself.

Run: python "tools\\patches\\release_0_1_30_version.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('release_0_1_30_version', [
    ('package.json', '  "version": "0.1.29",', '  "version": "0.1.30",'),
])
