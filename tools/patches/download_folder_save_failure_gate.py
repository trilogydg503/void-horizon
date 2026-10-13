"""Include the added failed-preference native check in the package gate count."""
from patchlib import apply

apply('download folder save failure gate', [
    ('test/packaged/run.ts', '  assert.equal(native.passed, 29);', '  assert.equal(native.passed, 30);'),
])
