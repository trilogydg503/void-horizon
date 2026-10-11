"""Report each independent store's actual saving state and retain the real UI regression."""
from patchlib import apply
apply('BUG-024_library_persistence', [
('src/shared/browser.ts', '  /** True only while both stores are written to disk. */\n  saved: boolean;', '  /** Combined status retained; panel notices use each independent store. */\n  saved: boolean;\n  bookmarksSaved: boolean; historySaved: boolean;'),
('src/main/browser-shell.ts', "historyTotal: 0, saved: false, notice: ''", "historyTotal: 0, saved: false, bookmarksSaved: false, historySaved: false, notice: ''"),
('src/main/browser-shell.ts', '      saved: library.bookmarks.persistent && library.history.persistent,', '      saved: library.bookmarks.persistent && library.history.persistent,\n      bookmarksSaved: library.bookmarks.persistent, historySaved: library.history.persistent,'),
('src/ui/browser.ts', "  const saving = library.saved ? 'Saved for this profile.' : 'Not saved: changes last for this run only.';", "  const saving = (saved: boolean): string => saved ? 'Saved for this profile.' : 'Not saved: changes last for this run only.';"),
('src/ui/browser.ts', "element('bookmarks-note').textContent = [saving,", "element('bookmarks-note').textContent = [saving(library.bookmarksSaved),"),
('src/ui/browser.ts', "element('history-note').textContent = [saving,", "element('history-note').textContent = [saving(library.historySaved),"),
('test/import/run.ts', "    assert.equal(other.state().bookmarkImport!.canConfirm, true);", "    assert.equal(other.state().bookmarkImport!.canConfirm, true);\n    assert.match(await evaluate<string>(other.ui.webContents, \"document.getElementById('bookmarks-note').textContent\"), /^Saved for this profile\\./);\n    await command(other, { action: 'history-panel', open: true });\n    assert.match(await evaluate<string>(other.ui.webContents, \"document.getElementById('history-note').textContent\"), /^Not saved:/);\n    await command(other, { action: 'bookmarks-panel', open: true });"),
])
