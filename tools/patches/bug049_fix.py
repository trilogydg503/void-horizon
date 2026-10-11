"""Persist startup retention and retain failed history writes for an idle retry."""
from patchlib import apply

apply('BUG-049 fix', [
    ('src/main/history.ts', '      if (dropped > 0) store.save();', '      if (dropped > 0 || store.dirty) store.save();'),
    ('src/main/history.ts', '    this.entries = keep.slice(Math.max(0, keep.length - MAX_HISTORY));', '''    const retained = keep.slice(Math.max(0, keep.length - MAX_HISTORY));
    if (retained.length !== this.entries.length) this.dirty = true;
    this.entries = retained;'''),
    ('src/main/history.ts', '      this.writeError = `History could not be saved (${errorCode(error)}). Visits in this session are kept in memory only.`;', '''      this.dirty = true;
      this.writeError = `History could not be saved (${errorCode(error)}). Changes are in memory only; pruned or removed visits may remain on disk.`;'''),
    ('tools/audit-2026-10-11.mjs', '// Loading prunes memory, but closing an otherwise idle store does not prune disk.', '// BUG-049: startup retention reaches disk even without new visits before close.'),
    ('tools/audit-2026-10-11.mjs', "  assert.equal(json(file).entries.length, 2);\n  results.push({ bug: 'BUG-049', outcome: 'REPRODUCED'", "  assert.equal(json(file).entries.length, 1);\n  results.push({ bug: 'BUG-049', outcome: 'PASS'"),
    ('tools/audit-2026-10-11.mjs', 'expiredEntryRetained: true', 'expiredEntryRetained: false'),
])
