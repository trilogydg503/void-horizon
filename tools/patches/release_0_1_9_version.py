"""Prepare 0.1.9 for BUG-125 through BUG-128; dependency/runtime pins unchanged."""
from patchlib import apply

apply('release_0_1_9_version', [
    ('package.json', '  "version": "0.1.8",', '  "version": "0.1.9",'),
    ('package-lock.json', '{\n  "name": "void-horizon",\n  "version": "0.1.8",',
     '{\n  "name": "void-horizon",\n  "version": "0.1.9",'),
    ('package-lock.json', '    "": {\n      "name": "void-horizon",\n      "version": "0.1.8",',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.9",'),
])
