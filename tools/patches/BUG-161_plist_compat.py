"""BUG-161: npm audit flags plist <5.0.1 (GHSA-rwwr-mcmf-whxp) under @electron/packager.

A plain override breaks packaging: plist 5 has no default export. tools/plist-compat (new files, written directly)
wraps plist 5.2.2 in the old shape; every `plist` in the tree now resolves to it. Build tooling only.

Run: python "tools\\patches\\BUG-161_plist_compat.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('BUG-161_plist_compat', [
    ('package.json', '    "minimatch": "11.0.10"\n', '    "minimatch": "11.0.10",\n    "plist": "$plist"\n'),
    ('package.json', '    "eslint": "10.12.0",\n', '    "eslint": "10.12.0",\n    "plist": "file:tools/plist-compat",\n'),
])
