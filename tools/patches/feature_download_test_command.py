from patchlib import apply
apply('feature_download_test_command', [
    ('package.json', '    "test:downloads": "electron out/test/downloads/run.js",',
     '    "test:downloads": "electron out/test/downloads/run.js",\n    "test:download-resume": "electron out/test/download-resume/run.js",'),
    ('package.json', 'npm run test:downloads && npm run test:download-folder', 'npm run test:downloads && npm run test:download-resume && npm run test:download-folder'),
])
