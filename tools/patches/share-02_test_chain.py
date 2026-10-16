"""Page sharing: add the native share suite to npm scripts and the full chain."""
from patchlib import apply

apply('share test chain', [
    ('package.json',
     '    "test:viewer": "electron out/test/viewer/run.js",\n',
     '    "test:viewer": "electron out/test/viewer/run.js",\n'
     '    "test:share": "electron out/test/share/run.js",\n'),
    ('package.json',
     '&& npm run test:viewer && ',
     '&& npm run test:viewer && npm run test:share && '),
])
