"""BUG-044 regression: a saved blank tab restarts as an ordinary new tab, not a dormant one."""
from patchlib import apply

RESTORE = 'test/restore/run.ts'

apply('BUG-044 regression', [
    (RESTORE,
     "    assert.equal(b.shell.tabs.active!.restorePending, true);\n"
     "    assert.equal(b.shell.tabs.active!.contents.getURL(), '');\n"
     "    assert.equal(fixture.seen('restored-basic')",
     "    assert.equal(b.shell.tabs.active!.restorePending, true);\n"
     "    assert.equal(b.shell.tabs.active!.contents.getURL(), '');\n"
     "    // BUG-044: the saved blank tab returns as an ordinary new tab, not a dormant \"Saved\" one.\n"
     "    assert.equal(b.shell.state().tabs[3]!.deferred, false); assert.equal(isFreshTab(b.shell.tabs.all[3]!), true);\n"
     "    assert.equal(fixture.seen('restored-basic')"),
    (RESTORE,
     "    assert.equal(b.shell.tabs.active!.restorePending, true); // Closing a neighbor isn't consent to open this saved tab.\n",
     "    // Closing a neighbor isn't consent to open a saved tab. The successor is the restored blank tab (BUG-044).\n"
     "    assert.equal(isFreshTab(b.shell.tabs.active!) || b.shell.tabs.active!.restorePending, true);\n"),
    (RESTORE,
     "    assert.ok(c.shell.tabs.all.slice(0, -1).every((tab) => tab.restorePending));\n",
     "    assert.equal(c.shell.tabs.all[0]!.restorePending, true); assert.equal(isFreshTab(c.shell.tabs.all[1]!), true);\n"),
])
