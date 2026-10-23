"""U2 (docs/UPDATES.md): run the share install suite as `npm run test:install` and in `npm test`."""
from patchlib import apply

LAUNCHER = '    "test:launcher": "powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1",\n'

apply('Updates U2 install suite', [
    ('package.json', LAUNCHER, LAUNCHER + '    "test:install": "node out/test/install/run.js",\n'),
    ('package.json', '&& npm run test:launcher",', '&& npm run test:launcher && npm run test:install",'),
])
