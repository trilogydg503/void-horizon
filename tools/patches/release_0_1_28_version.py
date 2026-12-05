"""Set app version 0.1.28 (Print selection and Electron 45.6.1). 0.1.27 was published on 2026-12-02.
The lockfile is then updated by npm itself.

Run: python "tools\\patches\\release_0_1_28_version.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('release_0_1_28_version', [
    ('package.json', '  "version": "0.1.27",', '  "version": "0.1.28",'),
])
