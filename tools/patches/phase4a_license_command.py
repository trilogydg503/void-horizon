"""Expose the explicit maintainer metadata refresh without adding network to packaging."""
from patchlib import apply

apply('Phase 4a preferred-source metadata', [
    ('package.json', '    "package:windows": "npm run build && node scripts/package-windows.mjs",',
     '    "licenses:refresh": "node scripts/update-mpl-sources.mjs",\n'
     '    "package:windows": "npm run build && node scripts/package-windows.mjs",'),
])
