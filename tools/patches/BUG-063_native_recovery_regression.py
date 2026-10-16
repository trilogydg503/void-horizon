"""Exercise the oversized-cache repair through native update/media/restart/rollback."""
from patchlib import apply

apply('BUG-063 native cache recovery regression', [
    ('test/updates/run.ts',
     "import assert from 'node:assert/strict';",
     "import assert from 'node:assert/strict';\nimport { createHash } from 'node:crypto';"),
    ('test/updates/run.ts',
     "import { FilterCache } from '../../src/main/shield/filter-cache';",
     "import { MAX_LIST_BYTES } from '../../src/main/shield/baseline';\nimport { FilterCache } from '../../src/main/shield/filter-cache';"),
    ('test/updates/run.ts',
     "    stage = 'update from the panel';",
     """    // BUG-063: the incoming list must repair an oversized hash-named cache entry.
    // This is only the fresh fixture cache, while real user-started fixture audio plays.
    const updatedBytes = Buffer.from(UPDATED);
    const cached = path.join(CACHE, `${createHash('sha256').update(updatedBytes).digest('hex')}.txt`);
    fs.mkdirSync(CACHE, { recursive: true });
    const corrupt = fs.openSync(cached, 'wx');
    try { fs.ftruncateSync(corrupt, MAX_LIST_BYTES + 1); } finally { fs.closeSync(corrupt); }

    stage = 'update from the panel';"""),
    ('test/updates/run.ts',
     "    pass('a panel update swaps engines off the main thread without reloading or interrupting playback');",
     """    pass('a panel update swaps engines off the main thread without reloading or interrupting playback');
    assert.deepEqual(fs.readFileSync(cached), updatedBytes);
    assert.equal(fs.readdirSync(CACHE).some((name) => name.endsWith('.tmp')), false);
    pass('BUG-063: the panel update atomically repairs oversized cache bytes while playback continues');"""),
])
