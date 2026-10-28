from patchlib import apply

apply('feature_reopen_test_command', [
    ('package.json', '    "test:restore": "electron out/test/restore/run.js",',
     '    "test:restore": "electron out/test/restore/run.js",\n    "test:reopen": "electron out/test/reopen/run.js",'),
    ('package.json', 'npm run test:restore && npm run test:page-tools',
     'npm run test:restore && npm run test:reopen && npm run test:page-tools'),
])
