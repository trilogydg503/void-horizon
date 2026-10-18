"""Include native owned-blob controls in source and packaged gates."""
from patchlib import apply

apply('BUG-087 regression gates', [
    ('package.json', '    "test:pdf-popups": "electron out/test/pdf-popups/run.js",\n',
     '    "test:pdf-popups": "electron out/test/pdf-popups/run.js",\n    "test:blob-popups": "electron out/test/blob-popups/run.js",\n'),
    ('package.json', 'npm run test:pdf-popups && npm run test:share', 'npm run test:pdf-popups && npm run test:blob-popups && npm run test:share'),
    ('scripts/package-windows.mjs', "    await copy('out/test/download-folder/checks.js');\n",
     "    await copy('out/test/download-folder/checks.js');\n    await copy('out/test/blob-popups/checks.js');\n"),
    ('test/packaged/native.ts', "import { downloadFolderChecks } from '../download-folder/checks';\n",
     "import { downloadFolderChecks } from '../download-folder/checks';\nimport { blobPopupChecks } from '../blob-popups/checks';\n"),
    ('test/packaged/native.ts', "    stage = 'packaged early player hook';\n",
     "    stage = 'packaged owned blob popups';\n    await blobPopupChecks(ROOT, pass);\n\n    stage = 'packaged early player hook';\n"),
    ('test/packaged/run.ts', '  assert.equal(native.passed, 34);\n', '  assert.equal(native.passed, 42);\n'),
])
