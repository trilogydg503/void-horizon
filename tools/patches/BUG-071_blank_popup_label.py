"""BUG-071 fix: only a fresh tab gets the new-tab treatment.

Main publishes whether a tab is fresh (nothing loaded, no opener, not restored).
Any other about:blank page shows its real address and an honest label.
"""
from patchlib import apply

apply('BUG-071 truthful about:blank labels', [
    ('src/shared/browser.ts', '  deferred: boolean;\n',
     '  deferred: boolean;\n'
     '  /** Nothing loaded, no opener, not restored: the browser\'s own new-tab surface. */\n'
     '  fresh: boolean;\n'),
    ('src/main/browser-shell.ts', 'deferred: tab.restorePending,\n',
     'deferred: tab.restorePending, fresh: isFreshTab(tab),\n'),
    ('src/ui/browser.ts', "(active?.url === 'about:blank' ? '' : active?.url ?? '')",
     "(active?.fresh ? '' : active?.url ?? '')"),
    ('src/ui/browser.ts', "!tab.url || tab.url === 'about:blank' ? 'New tab' : tab.url",
     "tab.fresh || !tab.url ? 'New tab' : tab.url"),
    ('src/ui/browser.ts', "active?.url.startsWith('https:') ? 'HTTPS' : 'New tab';",
     "active?.url.startsWith('https:') ? 'HTTPS'\n"
     "    // BUG-071: a page written into about:blank by its opener is not the browser's new tab.\n"
     "    : active?.fresh || !active?.url ? 'New tab' : 'Blank page · no web address';"),
])
