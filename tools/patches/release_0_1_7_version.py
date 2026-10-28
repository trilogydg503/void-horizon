"""Bump source to 0.1.7 for BUG-122; no dependency or release-artifact changes."""
from patchlib import apply

apply('release_0_1_7_version', [
    ('package.json', '  "version": "0.1.6",', '  "version": "0.1.7",'),
    ('package-lock.json', '{\n  "name": "void-horizon",\n  "version": "0.1.6",', '{\n  "name": "void-horizon",\n  "version": "0.1.7",'),
    ('package-lock.json', '    "": {\n      "name": "void-horizon",\n      "version": "0.1.6",', '    "": {\n      "name": "void-horizon",\n      "version": "0.1.7",'),
])
