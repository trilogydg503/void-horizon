from patchlib import apply
apply('BUG-122_patch_guard', [
    ('tools/patches/release_0_1_6.py', 'from patchlib import apply\n',
     "from patchlib import apply, already_applied\n\nalready_applied('release_0_1_6', [('package.json', '\"version\": \"0.1.6\"'), ('test/packaged/native.ts', 'dailyFeatureChecks(ROOT,'), ('scripts/package-windows.mjs', \"copy('out/test/packaged/daily-features.js')\")])\n"),
])
