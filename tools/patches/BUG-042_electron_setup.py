"""Serialize Electron binary installation before parallel Node unit subprocesses."""
from patchlib import apply

apply('BUG-042 Electron setup', [
    ('package.json', '    "test:unit": "node --test \\"out/test/unit/**/*.test.js\\"",',
     '    "pretest:unit": "npm run setup:electron",\n'
     '    "test:unit": "node --test \\"out/test/unit/**/*.test.js\\"",'),
])
