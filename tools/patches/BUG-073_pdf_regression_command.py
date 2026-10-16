"""Include the native PDF popup regression suite in normal verification."""
from patchlib import apply

apply('PDF popup regression command', [
    ('package.json',
     '    "test:viewer": "electron out/test/viewer/run.js",',
     '    "test:viewer": "electron out/test/viewer/run.js",\n    "test:pdf-popups": "electron out/test/pdf-popups/run.js",'),
    ('package.json',
     '&& npm run test:viewer && npm run test:share',
     '&& npm run test:viewer && npm run test:pdf-popups && npm run test:share'),
])
