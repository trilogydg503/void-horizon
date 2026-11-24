"""Set app version 0.1.24 (Electron 45.5.0 runtime update). The lockfile is then updated by npm itself.

Run: python "tools\\patches\\release_0_1_24_version.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('release_0_1_24_version', [
    ('package.json', '  "version": "0.1.23",', '  "version": "0.1.24",'),
])
