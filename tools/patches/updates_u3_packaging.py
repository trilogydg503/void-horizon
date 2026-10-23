"""U3 (docs/UPDATES.md): package the release public key and the restart helper; gate both."""
from patchlib import apply

PACKAGE = 'scripts/package-windows.mjs'
FRESHNESS = 'test/packaged/freshness.ts'
PACKAGED = 'test/packaged/run.ts'

MPL = "  await copy('assets/licenses/MPL-SOURCES.json');\n"
NOTICES_PASS = "  pass('full dependency license texts, source archives, runtime notices and filter provenance are shipped');\n"

apply('Updates U3 packaging', [
    (PACKAGE, MPL,
     MPL
     + "  // The owner's release public key (docs/UPDATES.md): installed copies verify app updates with it.\n"
     + "  if (await fs.access(path.join(root, 'assets/update/release-public-key.pem')).then(() => true, () => false)) await copy('assets/update/release-public-key.pem');\n"
     + "  else console.log('No release key yet (npm run release:keygen): this package cannot verify app updates.');\n"),
    (PACKAGE,
     "    extraResource: [path.join(stage, 'THIRD-PARTY-NOTICES.txt'), path.join(stage, 'DEPENDENCIES.json')],\n",
     "    extraResource: [path.join(stage, 'THIRD-PARTY-NOTICES.txt'), path.join(stage, 'DEPENDENCIES.json'), path.join(root, 'scripts/update-helper.ps1')],\n"),
    (FRESHNESS,
     "const OWNED_ROOTS = ['out', 'src/ui', 'assets/icons', 'assets/filters', 'assets/licenses'];\n",
     "const OWNED_ROOTS = ['out', 'src/ui', 'assets/icons', 'assets/filters', 'assets/licenses', 'assets/update'];\n"),
    (FRESHNESS,
     "    'assets/filters/PROVENANCE.json', 'assets/filters/NOTICE.md');\n",
     "    'assets/filters/PROVENANCE.json', 'assets/filters/NOTICE.md');\n"
     "  // Present once the owner has run release:keygen (docs/UPDATES.md).\n"
     "  if (fs.existsSync(path.join(root, 'assets/update/release-public-key.pem'))) files.push('assets/update/release-public-key.pem');\n"),
    (PACKAGED, NOTICES_PASS,
     NOTICES_PASS
     + "  assert.ok(fs.readFileSync(path.join(directory, 'resources/update-helper.ps1')).equals(fs.readFileSync(path.join(ROOT, 'scripts/update-helper.ps1'))), 'Stale or missing restart helper');\n"
     + "  pass('the app-update restart helper ships beside the archive and byte-matches its source');\n"),
])
