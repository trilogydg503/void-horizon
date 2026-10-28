"""Release 0.1.4: carries Download image / Copy image in the page context menu (7f1c170) to
installed copies. Bumps the app version in package.json and the lockfile root entries only.

Run: python "tools\\patches\\release_0_1_4_version.py"  (idempotent)
"""
from patchlib import apply

apply('release_0_1_4_version', [
    ('package.json', '  "version": "0.1.3",', '  "version": "0.1.4",'),
    ('package-lock.json',
     '{\n  "name": "void-horizon",\n  "version": "0.1.3",\n',
     '{\n  "name": "void-horizon",\n  "version": "0.1.4",\n'),
    ('package-lock.json',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.3",\n',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.4",\n'),
])
