"""Set app version 0.1.26 (address bar Paste and go; Downloads → Open; Electron 45.5.0 unchanged).
The lockfile is then updated by npm itself.

Run: python "tools\\patches\\release_0_1_26_version.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('release_0_1_26_version', [
    ('package.json', '  "version": "0.1.25",', '  "version": "0.1.26",'),
])
