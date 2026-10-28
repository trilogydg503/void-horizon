"""Record cached document saves without another request or new privileged IPC."""
from patchlib import apply

apply('BUG-122_document_save_history', [
    ('src/main/document-viewer.ts', '  readonly sourceUrl: string;', '  readonly sourceUrl: string;\n  /** Redacted origin that initiated the original document transfer. */\n  readonly initiator: string;'),
    ('src/main/document-viewer.ts', 'details: { choice: ViewerChoice; name: string; source: string; sourceUrl: string }', 'details: { choice: ViewerChoice; name: string; source: string; sourceUrl: string; initiator?: string }'),
    ('src/main/document-viewer.ts', 'const document: ViewerDocument = { ...details, token, file,', "const document: ViewerDocument = { ...details, initiator: details.initiator ?? 'Unknown source', token, file,"),
    ('src/main/browser-shell.ts', "sourceUrl: page ? '' : url }, () => this.schedulePublish());", "sourceUrl: page ? '' : url, initiator: downloadSource(item.getInitiatorOrigin()) }, () => this.schedulePublish());"),
    ('src/main/browser-shell.ts', '      if (!open) { this.messages.set(tab.id, `Saved a copy to ${saved.path}.${marking}`); return; }',
     "      downloads.recordSavedCopy(this.downloadOwner, saved.path, { source: document.source, initiator: document.initiator, detail: marking.trim() });\n      if (!open) { this.messages.set(tab.id, `Saved a copy to ${saved.path}.${marking}`); return; }"),
    ('src/main/downloads.ts', '  list(owner: number): DownloadState[] {', '''  /** Main-only cached save: record the successfully placed file, never fetch its source. */
  recordSavedCopy(owner: number, file: string, provenance: { source: string; initiator: string; detail?: string }): void {
    const handlers = this.owners.get(owner);
    if (!handlers || handlers.window.isDestroyed()) throw new Error('Download window is closed');
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || !Number.isSafeInteger(stat.size) || stat.size < 0) throw new Error('Saved document is not a regular file');
    this.prune(owner);
    const state: DownloadState = { id: this.nextId++, name: path.basename(file), source: provenance.source, initiator: provenance.initiator,
      received: stat.size, total: stat.size, status: 'completed', path: file, detail: provenance.detail ?? '',
      retryPending: false, retryable: false, choosing: false, canResume: false, startedAt: Date.now() };
    this.entries.set(state.id, { owner, state, url: '', folder: path.dirname(file) });
    handlers.changed();
  }

  list(owner: number): DownloadState[] {'''),
    ('test/viewer/run.ts', '    assert.equal(browser.state().downloads.length, rows);', '    assert.equal(browser.state().downloads.length, rows + 1);\n    assert.equal(browser.state().downloads.at(-1)!.path, savedPdf);\n    assert.equal(browser.state().downloads.at(-1)!.status, \'completed\');'),
    ('test/viewer/run.ts', 'the PDF viewer\'s own Save keeps the cached bytes and ZoneId=3 with no new request or download row', 'the PDF viewer\'s own Save keeps cached bytes/ZoneId=3, adds one Completed download row and makes no new request'),
    ('test/viewer-save-history/checks.ts', '    await close(privateBrowser); await disposePrivateProfile(privateProfile);', '    const privateOwner = privateBrowser.window.id;\n    await close(privateBrowser); await disposePrivateProfile(privateProfile);'),
    ('test/viewer-save-history/checks.ts', 'privateProfile.downloads.list(privateBrowser.window.id).length', 'privateProfile.downloads.list(privateOwner).length'),
])
