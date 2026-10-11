"""Verify startup disk retention through the real source and packaged entry points."""
from patchlib import apply

apply('BUG-049 native gate', [
    ('test/instance/run.ts', "import { SESSION_FILE, type SavedSession } from '../../src/main/session-restore';", "import { SESSION_FILE, type SavedSession } from '../../src/main/session-restore';\nimport { HISTORY_FILE } from '../../src/main/history';"),
    ('test/instance/run.ts', '    const restored = launch(); launched.push(restored);', '''    // No websites are opened on this restart. Seed expiry into only this fixture profile.
    const historyFile = path.join(DATA, HISTORY_FILE);
    const retainedHistory = JSON.parse(fs.readFileSync(historyFile, 'utf8')) as { schema: number; entries: { url: string; title: string; visitedAt: number }[] };
    const expiredUrl = 'https://expired-fixture.example/';
    retainedHistory.entries.push({ url: expiredUrl, title: 'Expired fixture', visitedAt: Date.now() - 91 * 86400000 });
    fs.writeFileSync(historyFile, JSON.stringify(retainedHistory));
    const restored = launch(); launched.push(restored);'''),
    ('test/instance/run.ts', '    await closeNormally(restored);', '''    await wait(() => {
      const history = JSON.parse(fs.readFileSync(historyFile, 'utf8')) as typeof retainedHistory;
      return history.entries.length === retainedHistory.entries.length - 1 && !history.entries.some((entry) => entry.url === expiredUrl);
    });
    await closeNormally(restored);
    const prunedHistory = JSON.parse(fs.readFileSync(historyFile, 'utf8')) as typeof retainedHistory;
    assert.equal(prunedHistory.entries.length, retainedHistory.entries.length - 1);
    assert.equal(prunedHistory.entries.some((entry) => entry.url === expiredUrl), false);
    pass('BUG-049 production idle restart removes expired history from disk without opening websites');'''),
    ('test/packaged/run.ts', 'assert.equal(instance.passed, 6);', 'assert.equal(instance.passed, 7);'),
])
