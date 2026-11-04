"""Prepare 0.1.11 with the BUG-132 fix; runtime and dependency pins unchanged."""
from patchlib import apply

apply('release_0_1_11_version', [
    ('package.json', '  "version": "0.1.10",', '  "version": "0.1.11",'),
    ('package-lock.json', '{\n  "name": "void-horizon",\n  "version": "0.1.10",',
     '{\n  "name": "void-horizon",\n  "version": "0.1.11",'),
    ('package-lock.json', '    "": {\n      "name": "void-horizon",\n      "version": "0.1.10",',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.11",'),
])
