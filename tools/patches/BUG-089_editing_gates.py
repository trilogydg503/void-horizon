"""Run native text editing regressions in source and the packaged companion."""
from patchlib import apply
apply('BUG-089 editing gates', [
    ('package.json', '    "test:blob-popups": "electron out/test/blob-popups/run.js",\n',
     '    "test:blob-popups": "electron out/test/blob-popups/run.js",\n    "test:text-editing": "electron out/test/text-editing/run.js",\n'),
    ('package.json', 'npm run test:blob-popups && npm run test:share', 'npm run test:blob-popups && npm run test:text-editing && npm run test:share'),
    ('scripts/package-windows.mjs', "    await copy('out/test/blob-popups/checks.js');\n",
     "    await copy('out/test/blob-popups/checks.js');\n    await copy('out/test/text-editing/checks.js');\n"),
    ('test/packaged/native.ts', "import { blobPopupChecks } from '../blob-popups/checks';\n",
     "import { blobPopupChecks } from '../blob-popups/checks';\nimport { textEditingChecks } from '../text-editing/checks';\n"),
    ('test/packaged/native.ts', "    stage = 'packaged owned blob popups';\n",
     "    stage = 'packaged text editing';\n    await textEditingChecks(ROOT, pass);\n\n    stage = 'packaged owned blob popups';\n"),
    ('test/packaged/run.ts', '  assert.equal(native.passed, 42);\n', '  assert.equal(native.passed, 51);\n'),
])
