"""Keep ignored verification output out of the tracked-code lint gate."""
from patchlib import apply

apply('BUG-106 generated evidence lint scope', [
    ('eslint.config.mjs',
     "{ ignores: ['out/**', 'node_modules/**', 'assets/**', 'release/**'] }",
     "{ ignores: ['out/**', 'node_modules/**', 'assets/**', 'release/**', 'test-results/**'] }"),
])
