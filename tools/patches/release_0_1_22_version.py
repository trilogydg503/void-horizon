"""Set app version 0.1.22. The lockfile is then updated by npm itself.

Run: python "tools\\patches\\release_0_1_22_version.py"  (idempotent)
Then: npm install --package-lock-only --ignore-scripts
"""
from patchlib import apply

apply('release_0_1_22_version', [
    ('package.json', '  "version": "0.1.21",', '  "version": "0.1.22",'),
])
