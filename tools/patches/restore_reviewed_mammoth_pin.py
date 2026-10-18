"""Undo only npm audit --force's range loosening during owner-requested recovery."""
from patchlib import apply

apply('Restore reviewed Mammoth pin', [
    ('package.json', '"mammoth": "^1.13.0"', '"mammoth": "1.13.0"'),
    ('package-lock.json', '"mammoth": "^1.13.0"', '"mammoth": "1.13.0"'),
])
