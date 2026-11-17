"""Set app version 0.1.20. The lockfile is then updated by npm itself.

Run: python "tools\\patches\\release_0_1_20_version.py"  (idempotent)
Then: npm install --package-lock-only --ignore-scripts
"""
from patchlib import apply

apply('release_0_1_20_version', [
    ('package.json', '  "version": "0.1.19",', '  "version": "0.1.20",'),
])
