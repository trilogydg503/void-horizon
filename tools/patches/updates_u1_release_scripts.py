"""U1 (docs/UPDATES.md): npm commands for the release key and share publishing."""
from patchlib import apply

FIXTURE = '    "package:fixture": "node scripts/package-windows.mjs --fixture",\n'

apply('Updates U1 release scripts', [
    ('package.json', FIXTURE,
     FIXTURE
     + '    "release:keygen": "npm run build && node scripts/release-keygen.mjs",\n'
     + '    "release:publish": "npm run build && node scripts/release-publish.mjs",\n'),
])
