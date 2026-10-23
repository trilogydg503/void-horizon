"""U3 (docs/UPDATES.md): restart-helper and app-update suites as npm scripts and in `npm test`.

Inserted before test:launcher (not after test:install) so updates_u2_install_suite.py's own
text stays intact and that script keeps replaying as a no-op.
"""
from patchlib import apply

INSTALL = '    "test:install": "node out/test/install/run.js",\n'

apply('Updates U3 test chain', [
    ('package.json', INSTALL,
     INSTALL
     + '    "test:update-helper": "node out/test/app-update/helper.js",\n'
     + '    "test:app-update": "electron out/test/app-update/run.js",\n'),
    ('package.json', '&& npm run test:sockets && npm run test:launcher',
     '&& npm run test:sockets && npm run test:update-helper && npm run test:app-update && npm run test:launcher'),
])
