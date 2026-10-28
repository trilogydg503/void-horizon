"""BUG-117: the packaged gate failed on rc-0-1-4-2026-10-28 with `58 !== 55`. The packaged
fixture runs textEditingChecks, and 7f1c170 added three image stages there without raising
the packaged native count. All 58 checks passed; only the hard-coded expectation was stale.

Run: python "tools\\patches\\BUG-117_packaged_native_count.py"  (idempotent)
"""
from patchlib import apply

apply('BUG-117_packaged_native_count', [
    ('test/packaged/run.ts',
     '  assert.equal(native.passed, 55);\n',
     '  // 58 since the image menu stages (Download image / Copy image) joined textEditingChecks.\n'
     '  assert.equal(native.passed, 58);\n'),
])
