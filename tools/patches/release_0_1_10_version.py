"""Prepare the latest daily source as 0.1.10; runtime/dependency pins unchanged."""
from patchlib import apply

apply('release_0_1_10_version', [
    ('package.json', '  "version": "0.1.9",', '  "version": "0.1.10",'),
    ('package-lock.json', '{\n  "name": "void-horizon",\n  "version": "0.1.9",',
     '{\n  "name": "void-horizon",\n  "version": "0.1.10",'),
    ('package-lock.json', '    "": {\n      "name": "void-horizon",\n      "version": "0.1.9",',
     '    "": {\n      "name": "void-horizon",\n      "version": "0.1.10",'),
])
