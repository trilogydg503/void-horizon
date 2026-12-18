"""Set app version 0.1.34 (Electron 45.8.2, unchanged). 0.1.33 was published on 2026-12-18. The lockfile is then updated
by npm itself.

Run: python "tools\\patches\\release_0_1_34_version.py"  (idempotent)
Then: npm install --package-lock-only --ignore-scripts
"""
from patchlib import apply

apply('release_0_1_34_version', [
    ('package.json', '  "version": "0.1.33",', '  "version": "0.1.34",'),
])
