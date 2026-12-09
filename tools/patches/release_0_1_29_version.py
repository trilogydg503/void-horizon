"""Set app version 0.1.29 (tab rearrangement, BUG-146 window placement and Electron 45.6.2). 0.1.28 was published on
2026-12-05. The lockfile is then updated by npm itself.

Run: python "tools\\patches\\release_0_1_29_version.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('release_0_1_29_version', [
    ('package.json', '  "version": "0.1.28",', '  "version": "0.1.29",'),
])
