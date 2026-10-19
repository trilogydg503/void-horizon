"""Add the owner-approved real Windows clipboard suite to npm test (2026-10-19)."""
from patchlib import apply

apply('Real clipboard suite gate', [
    ('package.json',
     '    "test:text-editing": "electron out/test/text-editing/run.js",\n',
     '    "test:text-editing": "electron out/test/text-editing/run.js",\n'
     '    "test:clipboard": "electron out/test/clipboard/run.js",\n'),
    ('package.json',
     'npm run test:text-editing && npm run test:share',
     'npm run test:text-editing && npm run test:clipboard && npm run test:share'),
])
