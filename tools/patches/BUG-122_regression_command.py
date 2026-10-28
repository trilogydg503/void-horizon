from patchlib import apply
apply('BUG-122_regression_command', [
    ('package.json', '    "test:viewer": "electron out/test/viewer/run.js",', '    "test:viewer": "electron out/test/viewer/run.js",\n    "test:viewer-save-history": "electron out/test/viewer-save-history/run.js",'),
    ('package.json', 'npm run test:viewer && npm run test:pdf-popups', 'npm run test:viewer && npm run test:viewer-save-history && npm run test:pdf-popups'),
])
