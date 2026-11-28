"""Set app version 0.1.25 (BUG-141 pop-up rules, BUG-142 procedural cosmetics, BUG-143 filter scripts and the
uBlock filters list; Electron 45.5.0 unchanged). The lockfile is then updated by npm itself.

Run: python "tools\\patches\\release_0_1_25_version.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('release_0_1_25_version', [
    ('package.json', '  "version": "0.1.24",', '  "version": "0.1.25",'),
])
