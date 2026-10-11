"""Add explicit packaging commands and exclude generated release contents from lint."""
from patchlib import apply

apply('Phase 4a packaging', [
    ('package.json', '    "setup:electron": "install-electron --no",',
     '    "licenses:refresh": "node scripts/update-mpl-sources.mjs",\n'
     '    "package:windows": "npm run build && node scripts/package-windows.mjs",\n'
     '    "package:fixture": "node scripts/package-windows.mjs --fixture",\n'
     '    "test:packaged": "node out/test/packaged/run.js",\n'
     '    "setup:electron": "install-electron --no",'),
    ('eslint.config.mjs', "{ ignores: ['out/**', 'node_modules/**', 'assets/**'] }",
     "{ ignores: ['out/**', 'node_modules/**', 'assets/**', 'release/**'] }"),
])
