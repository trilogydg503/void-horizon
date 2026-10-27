"""Release 0.1.3: carries BUG-116 (re-read the helper result and kept versions after the helper
reports) to installed copies, and gives BUG-114 Return a rollback target that has it (0.1.2).
Bumps the app version in package.json and the lockfile root entries only.

Run: python "tools\\patches\\release_0_1_3_version.py"  (idempotent)
"""
from patchlib import apply

apply('release_0_1_3_version', [
    ('package.json', '  "version": "0.1.2",', '  "version": "0.1.3",'),
    ('package-lock.json',
     '{\n  "name": "void-horizon",\n  "version": "0.1.2",\n',
     '{\n  "name": "void-horizon",\n  "version": "0.1.3",\n'),
    ('package-lock.json',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.2",\n',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.3",\n'),
])
