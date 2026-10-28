"""Bump source to 0.1.8 for BUG-123 and BUG-124; no dependency or release-artifact changes."""
from patchlib import apply

apply('release_0_1_8_version', [
    ('package.json', '  "version": "0.1.7",', '  "version": "0.1.8",'),
    ('package-lock.json', '{\n  "name": "void-horizon",\n  "version": "0.1.7",', '{\n  "name": "void-horizon",\n  "version": "0.1.8",'),
    ('package-lock.json', '    "": {\n      "name": "void-horizon",\n      "version": "0.1.7",', '    "": {\n      "name": "void-horizon",\n      "version": "0.1.8",'),
])
