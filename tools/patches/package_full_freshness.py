"""Replace the selected-module ASAR comparison with complete curated app freshness."""
from patchlib import apply

apply('package_full_freshness', [
    ('test/packaged/run.ts',
     "import { productionCookies } from './production-cookies';",
     "import { productionCookies } from './production-cookies';\nimport { verifyProductionArchive } from './freshness';"),
    ('test/packaged/run.ts',
     """  // The companion must not be the only package with the fix: compare production modules.
  for (const file of ['out/src/main/downloads.js', 'out/src/main/download-path.js', 'out/src/shared/browser.js', 'out/ui/src/ui/browser.js', 'out/src/main/profiles.js', 'out/src/main/shield/pipeline.js', 'out/src/main/tabs.js', 'out/src/main/shield/frame-cosmetics.js', 'out/src/main/shield/cosmetics.js', 'out/src/main/shield/youtube-preload.js', 'out/src/main/shield/youtube-policy.js', 'out/src/main/shield/exceptions.js', 'out/src/main/bookmarks.js', 'out/src/main/history.js', 'out/src/main/json-file.js']) {
    assert.deepEqual(asar.extractFile(archive, file.replaceAll('/', path.sep)), fs.readFileSync(path.join(ROOT, file)), `Stale production module: ${file}`);
  }
  pass('production ASAR contains current download fixes, app, icon and licensed baseline; excludes fixtures, installer, development files and source maps');""",
     """  // Check every shipped app module/asset, including files outside the former subset.
  const freshness = verifyProductionArchive(ROOT, entries, (file) => asar.extractFile(archive, file.replaceAll('/', path.sep)));
  pass(`production ASAR byte-matches all ${freshness.modules} compiled app modules and ${freshness.assets} curated assets; excludes fixtures, installer, development files and source maps`);"""),
])
