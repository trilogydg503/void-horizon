from patchlib import apply
apply('feature_bookmark_test_command', [
    ('package.json', '    "test:library": "electron out/test/library/run.js",',
     '    "test:library": "electron out/test/library/run.js",\n    "test:bookmark-folders": "electron out/test/bookmark-folders/run.js",'),
    ('package.json', 'npm run test:library && npm run test:autocomplete', 'npm run test:library && npm run test:bookmark-folders && npm run test:autocomplete'),
])
