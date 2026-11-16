"""BUG-138: the packaged gate expected 71 native checks; the right-click link menu (29ea040) added four.

The packaged fixture runs `textEditingChecks` (test/packaged/native.ts), which gained four link-menu stages.
All 75 passed in rc-0-1-18-2026-11-16; only the hard-coded count was stale. Test runner only: the production
package is unchanged.

Run: python "tools\\patches\\BUG-138_packaged_native_count.py"  (idempotent)
"""
from patchlib import apply

apply('BUG-138 packaged native count', [
    ('test/packaged/run.ts',
     "  // BUG-122 adds seven cached-document-save checks to the 64 existing native checks.\n"
     "  assert.equal(native.passed, 71);\n",
     "  // BUG-122 adds seven cached-document-save checks to the 64 existing native checks; the right-click link\n"
     "  // menu adds four text-editing stages (BUG-138).\n"
     "  assert.equal(native.passed, 75);\n"),
])
