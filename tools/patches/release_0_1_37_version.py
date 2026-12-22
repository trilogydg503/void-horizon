"""Set app version 0.1.37 (Electron 45.8.2, unchanged). 0.1.36 was published on 2026-12-22. The lockfile is then updated
by npm itself.

Run: python "tools\\patches\\release_0_1_37_version.py"  (idempotent)
Then: npm install --package-lock-only --ignore-scripts
"""
from patchlib import apply

apply('release_0_1_37_version', [
    ('package.json', '  "version": "0.1.36",', '  "version": "0.1.37",'),
])
