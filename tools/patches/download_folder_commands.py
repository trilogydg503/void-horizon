"""Wire source and packaged native folder checks into existing verification gates."""
from patchlib import apply

apply('download folder verification commands', [
    ('package.json', '    "test:downloads": "electron out/test/downloads/run.js",',
     '    "test:downloads": "electron out/test/downloads/run.js",\n    "test:download-folder": "electron out/test/download-folder/run.js",'),
    ('package.json', '&& npm run test:downloads && npm run test:strict',
     '&& npm run test:downloads && npm run test:download-folder && npm run test:strict'),
    ('test/packaged/native.ts', "import { BrowserShell } from '../../src/main/browser-shell';",
     "import { BrowserShell } from '../../src/main/browser-shell';\nimport { downloadFolderChecks } from '../download-folder/checks';"),
    ('test/packaged/native.ts', '    shell.window.close(); await wait(() => shell.window.isDestroyed());',
     '''    stage = 'packaged default download folder';
    const folderResults = await downloadFolderChecks(ROOT, path.join(DATA, 'folder-checks'), initialized.shield, initialized.status, DATA);
    for (const label of folderResults) pass(`ASAR folder: ${label}`);
    shell.window.close(); await wait(() => shell.window.isDestroyed());'''),
    ('scripts/package-windows.mjs', "    await copy('out/test/fixtures', undefined, jsOnly);",
     "    await copy('out/test/fixtures', undefined, jsOnly);\n    await copy('out/test/download-folder/checks.js');\n    await copy('out/test/capture.js');"),
    ('test/packaged/run.ts', '  assert.equal(native.passed, 19);', '  assert.equal(native.passed, 30);'),
])
