"""Verify frame cosmetics in the ASAR companion, with production source readback."""
from patchlib import apply

apply('YouTube packaged frames', [
    ('test/packaged/native.ts', "import { verifyPrivateStorage } from './private-storage';",
     "import { verifyPrivateStorage } from './private-storage';\nimport { verifyPackagedFrameCosmetics } from './frame-cosmetics';"),
    ('test/packaged/native.ts', '    stage = \'packaged private cookie blocking\';',
     "    stage = 'packaged frame cosmetics';\n    await verifyPackagedFrameCosmetics(ROOT, initialized);\n    pass('packaged YouTube-rule frame CSS works under restrictive style CSP; exception restores it, controls/isolation and first-request blocking hold');\n\n    stage = 'packaged private cookie blocking';"),
    ('scripts/package-windows.mjs', "    await copy('out/test/packaged/private-storage.js');",
     "    await copy('out/test/packaged/private-storage.js');\n    await copy('out/test/packaged/frame-cosmetics.js');"),
    ('test/packaged/run.ts', '  assert.equal(native.passed, 17);', '  assert.equal(native.passed, 18);'),
])
