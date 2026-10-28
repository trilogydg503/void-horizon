"""0.1.6 version and packaged acceptance for the four daily-use features."""
from patchlib import apply, already_applied

already_applied('release_0_1_6', [('package.json', '"version": "0.1.6"'), ('test/packaged/native.ts', 'dailyFeatureChecks(ROOT,'), ('scripts/package-windows.mjs', "copy('out/test/packaged/daily-features.js')")])

apply('release_0_1_6', [
    ('package.json', '  "version": "0.1.5",', '  "version": "0.1.6",'),
    ('package-lock.json', '{\n  "name": "void-horizon",\n  "version": "0.1.5",', '{\n  "name": "void-horizon",\n  "version": "0.1.6",'),
    ('package-lock.json', '    "": {\n      "name": "void-horizon",\n      "version": "0.1.5",', '    "": {\n      "name": "void-horizon",\n      "version": "0.1.6",'),
    ('scripts/package-windows.mjs', "    await copy('out/test/packaged/native.js');", "    await copy('out/test/packaged/native.js');\n    await copy('out/test/packaged/daily-features.js');"),
    ('test/packaged/native.ts', "import { verifyPackagedPlayer } from './player';", "import { verifyPackagedPlayer } from './player';\nimport { dailyFeatureChecks } from './daily-features';"),
    ('test/packaged/native.ts', "    stage = 'packaged bookmark completion';", "    stage = 'packaged daily features';\n    await dailyFeatureChecks(ROOT, DATA, fixture, pass);\n    stage = 'packaged bookmark completion';"),
    ('test/packaged/run.ts', '  // 58 since the image menu stages (Download image / Copy image) joined textEditingChecks.\n  assert.equal(native.passed, 58);',
     '  // Six ASAR daily-feature checks join the 58 existing native checks in 0.1.6.\n  assert.equal(native.passed, 64);'),
])
