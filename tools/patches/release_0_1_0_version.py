"""U5 (docs/UPDATES.md): first installable release, version 0.1.0 (package and lockfile root only)."""
from patchlib import apply

apply('Release 0.1.0 version', [
    ('package.json', '  "productName": "VOID HORIZON",\n  "version": "0.0.1",\n', '  "productName": "VOID HORIZON",\n  "version": "0.1.0",\n'),
    ('package-lock.json', '  "name": "void-horizon",\n  "version": "0.0.1",\n  "lockfileVersion": 3,\n',
     '  "name": "void-horizon",\n  "version": "0.1.0",\n  "lockfileVersion": 3,\n'),
    ('package-lock.json', '    "": {\n      "name": "void-horizon",\n      "version": "0.0.1",\n',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.0",\n'),
])
