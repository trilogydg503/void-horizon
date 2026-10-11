"""Retire the obsolete 4 MiB import expectation; full-capacity tests cover valid large batches."""
from patchlib import apply

apply('BUG-050 import contract', [
    ('test/unit/bookmark-import.test.ts', "test('invalid, oversized and capacity-exceeding batches leave memory, disk and IDs unchanged'", "test('invalid and capacity-exceeding batches leave memory, disk and IDs unchanged'"),
    ('test/unit/bookmark-import.test.ts', "  assert.throws(() => store.importEntries(Array.from({ length: 2500 }, (_, i) => ({ url: `https://s${i}.test/${'a'.repeat(1900)}`, title: 'Test' }))), /size limit/);\n", "  // Valid long batches are covered by library-capacity.test.ts (BUG-050).\n"),
])
