"""Page sharing: add the native share suite to npm scripts and the full chain."""
from patchlib import already_applied, apply

already_applied('share test chain', [
    ('package.json', '"test:share": "electron out/test/share/run.js"'),
    ('package.json', 'npm run test:share &&'),
])

apply('share test chain', [
    ('package.json',
     '    "test:viewer": "electron out/test/viewer/run.js",\n',
     '    "test:viewer": "electron out/test/viewer/run.js",\n'
     '    "test:share": "electron out/test/share/run.js",\n'),
    ('package.json',
     '&& npm run test:viewer && ',
     '&& npm run test:viewer && npm run test:share && '),
])
