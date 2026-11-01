"""Expose a focused offline/native YouTube suite; no production behavior changes."""
from patchlib import apply

apply('YouTube regression command', [
    ('scripts/test-youtube-regression.mjs',
     "import { fileURLToPath } from 'node:url';",
     "import { fileURLToPath, URL } from 'node:url';"),
    ('package.json',
     '    "test:youtube-variants": "electron out/test/youtube/variants.js",',
     '    "test:youtube-variants": "electron out/test/youtube/variants.js",\n'
     '    "test:youtube-regression": "npm run build && npm run setup:electron && node scripts/test-youtube-regression.mjs",'),
])
