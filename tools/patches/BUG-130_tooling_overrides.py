"""Pin fixed dev-tool transitives; direct packages and production runtime stay unchanged."""
from patchlib import apply

apply('BUG-130 tooling overrides', [
    ('package.json', '  "devDependencies": {',
     '  "overrides": {\n    "glob": "14.0.3",\n    "minimatch": "11.0.3"\n  },\n  "devDependencies": {'),
])
