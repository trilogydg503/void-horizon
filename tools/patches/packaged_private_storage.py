"""Wire explicit packaged private-storage backend checks into the existing fixture."""
from patchlib import apply

apply('packaged private storage', [
    ('test/packaged/native.ts',
     "import { disableNativeOcclusionForTests } from '../harness';",
     "import { disableNativeOcclusionForTests } from '../harness';\nimport { verifyPrivateStorage } from './private-storage';"),
    ('test/packaged/native.ts',
     "import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';",
     "import { createNormalProfile, createPrivateProfile } from '../../src/main/profiles';"),
    ('test/packaged/native.ts',
     """    await js(privateTab.contents, 'localStorage.setItem("packaged", "fixture")');
    assert.equal(privateProfile.session.isPersistent(), false);
    const privateContents = privateTab.contents; const privateUi = privateShell.ui.webContents;
    privateShell.window.close();
    await wait(() => privateShell.window.isDestroyed() && privateContents.isDestroyed() && privateUi.isDestroyed());
    await disposePrivateProfile(privateProfile);
    assert.deepEqual(await privateProfile.session.cookies.get({}), []);
""",
     "    await verifyPrivateStorage(ROOT, shell, privateShell, fixture, pass);\n"),
    ('test/packaged/run.ts', '  assert.equal(native.passed, 11);\n', '  assert.equal(native.passed, 15);\n'),
    ('test/packaged/run.ts',
     "'out/src/shared/browser.js', 'out/ui/src/ui/browser.js']",
     "'out/src/shared/browser.js', 'out/ui/src/ui/browser.js', 'out/src/main/profiles.js', 'out/src/main/shield/pipeline.js']"),
    ('scripts/package-windows.mjs',
     "    await copy('out/test/packaged/native.js');\n",
     "    await copy('out/test/packaged/native.js');\n    await copy('out/test/packaged/private-storage.js');\n"),
])
