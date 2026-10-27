"""Release 0.1.2: carries BUG-114 (Return after an owner-chosen rollback) to installed copies.
Bumps the app version in package.json and the lockfile root entries only.

Run: python "tools\\patches\\release_0_1_2_version.py"  (idempotent)
"""
from patchlib import apply

apply('release_0_1_2_version', [
    ('package.json', '  "version": "0.1.1",', '  "version": "0.1.2",'),
    ('package-lock.json',
     '{\n  "name": "void-horizon",\n  "version": "0.1.1",\n',
     '{\n  "name": "void-horizon",\n  "version": "0.1.2",\n'),
    ('package-lock.json',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.1",\n',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.2",\n'),
])
