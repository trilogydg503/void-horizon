from patchlib import apply
apply('BUG-122_packaged_regression', [
    ('scripts/package-windows.mjs', "    await copy('out/test/packaged/daily-features.js');", "    await copy('out/test/packaged/daily-features.js');\n    await copy('out/test/viewer-save-history/checks.js');"),
    ('test/packaged/native.ts', "import { dailyFeatureChecks } from './daily-features';", "import { dailyFeatureChecks } from './daily-features';\nimport { viewerSaveHistoryChecks } from '../viewer-save-history/checks';"),
    ('test/packaged/native.ts', "    stage = 'packaged daily features';", "    stage = 'packaged cached document save history';\n    await viewerSaveHistoryChecks(ROOT, path.join(DATA, 'viewer-save-history'), label => pass(`ASAR document history: ${label}`));\n    stage = 'packaged daily features';"),
    ('test/packaged/run.ts', '  // Six ASAR daily-feature checks join the 58 existing native checks in 0.1.6.\n  assert.equal(native.passed, 64);',
     '  // BUG-122 adds seven cached-document-save checks to the 64 existing native checks.\n  assert.equal(native.passed, 71);'),
])
