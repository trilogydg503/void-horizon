"""Document viewer slice 1: add the native viewer suite to npm scripts and the full chain."""
from patchlib import apply

apply('viewer test chain', [
    ('package.json',
     '    "test:save-as": "electron out/test/save-as/run.js",\n',
     '    "test:save-as": "electron out/test/save-as/run.js",\n'
     '    "test:viewer": "electron out/test/viewer/run.js",\n'),
    ('package.json',
     '&& npm run test:save-as && ',
     '&& npm run test:save-as && npm run test:viewer && '),
])
