"""Release 0.1.5: carries BUG-120 (websites see the plain Chromium user agent, 0930ef7) to
installed copies. Bumps the app version in package.json and the lockfile root entries only.

Run: python "tools\\patches\\release_0_1_5_version.py"  (idempotent)
"""
from patchlib import apply

apply('release_0_1_5_version', [
    ('package.json', '  "version": "0.1.4",', '  "version": "0.1.5",'),
    ('package-lock.json',
     '{\n  "name": "void-horizon",\n  "version": "0.1.4",\n',
     '{\n  "name": "void-horizon",\n  "version": "0.1.5",\n'),
    ('package-lock.json',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.4",\n',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.5",\n'),
])
