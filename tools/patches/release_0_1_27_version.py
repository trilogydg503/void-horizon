"""Set app version 0.1.27 (Electron 45.6.0 and the BUG-144 build-tool audit fix; app source as 0.1.26).
0.1.26 (Electron 45.5.0) was already published on 2026-11-29, so the 45.6.0 build needs a higher version.
The lockfile is then updated by npm itself.

Run: python "tools\\patches\\release_0_1_27_version.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('release_0_1_27_version', [
    ('package.json', '  "version": "0.1.26",', '  "version": "0.1.27",'),
])
