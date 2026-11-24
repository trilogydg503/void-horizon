"""Set app version 0.1.23 (BUG-139 Web Serial chooser). The lockfile is then updated by npm itself.

Run: python "tools\\patches\\release_0_1_23_version.py"  (idempotent)
Then: npm install --package-lock-only --ignore-scripts
"""
from patchlib import apply

apply('release_0_1_23_version', [
    ('package.json', '  "version": "0.1.22",', '  "version": "0.1.23",'),
])
