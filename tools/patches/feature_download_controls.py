from patchlib import apply, already_applied

already_applied('feature_download_controls', [('src/main/downloads.ts', '  setHistory(store:'), ('src/main/main.ts', 'profile.downloads.setHistory('), ('src/ui/browser.ts', 'download-history-note')])

apply('feature_download_controls', [
    ('src/shared/browser.ts', "'download-save-again' | 'download-reveal' |", "'download-save-again' | 'download-reveal' | 'download-pause' | 'download-resume' |"),
    ('src/shared/browser.ts', "'bookmark-import-cancel' | 'bookmark-export' }", "'bookmark-import-cancel' | 'bookmark-export' | 'download-clear-finished' }"),
    ('src/shared/browser.ts', "status: 'progressing' | 'completed' |", "status: 'progressing' | 'paused' | 'completed' |"),
    ('src/shared/browser.ts', '  path: string; detail: string; retryPending: boolean; active?: boolean;',
     '  path: string; detail: string; retryPending: boolean; active?: boolean;\n  canResume?: boolean; startedAt?: number; fromHistory?: boolean;'),
    ('src/shared/browser.ts', '  downloads: DownloadState[]; downloadFolder:', '  downloadHistory: { saved: boolean; notice: string };\n  downloads: DownloadState[]; downloadFolder:'),
    ('src/shared/browser.ts', "case 'bookmark-import-cancel': case 'bookmark-export':", "case 'bookmark-import-cancel': case 'bookmark-export': case 'download-clear-finished':"),
    ('src/shared/browser.ts', "case 'download-save-again': case 'download-reveal':", "case 'download-save-again': case 'download-reveal': case 'download-pause': case 'download-resume':"),
    ('src/main/downloads.ts', "import { isWebUrl } from './navigation-policy';", "import { isWebUrl } from './navigation-policy';\nimport type { DownloadHistoryStore } from './download-history';"),
    ('src/main/downloads.ts', '  private nextId = 1;', '  private nextId = 1;\n  private history: DownloadHistoryStore | undefined;'),
    ('src/main/downloads.ts', "        status: 'progressing', path: '', detail: '', retryPending: false, retryable: kind === 'web', choosing: false,", "        status: 'progressing', path: '', detail: '', retryPending: false, retryable: kind === 'web', choosing: false, startedAt: Date.now(), canResume: false,"),
    ('src/main/downloads.ts', "        entry.state.status = status === 'interrupted' ? 'interrupted' : 'progressing';", "        entry.state.canResume = item.canResume();\n        entry.state.status = status === 'interrupted' ? 'interrupted' : item.isPaused() ? 'paused' : 'progressing';"),
    ('src/main/downloads.ts', "? entry.state.retryable ? 'Transfer interrupted. Cancel, then Retry to start again.' : 'Transfer interrupted. Cancel, then download it again from the page.'", "? item.canResume() ? 'Transfer interrupted. Resume can continue it; the server may restart it from zero.' : entry.state.retryable ? 'Transfer interrupted. Cancel, then Retry to start again.' : 'Transfer interrupted. Cancel, then download it again from the page.'"),
    ('src/main/downloads.ts', '        cleanup();\n        if (entry.choice)', '        cleanup(); entry.state.canResume = false;\n        if (entry.choice)'),
    ('src/main/downloads.ts', '    this.owners.set(owner, handlers);', '''    for (const entry of this.entries.values()) if (entry.owner === 0) entry.owner = owner;
    this.owners.set(owner, { ...handlers, changed: () => { this.saveHistory(); handlers.changed(); } });'''),
    ('src/main/downloads.ts', '        if (entry.item) { const item = entry.item; entry.cleanup?.(); item.cancel(); }',
     "        if (entry.item) { const item = entry.item; entry.cleanup?.(); item.cancel(); entry.state.status = 'interrupted'; }"),
    ('src/main/downloads.ts', '        this.entries.delete(id);\n      }\n    };',
     "        if (this.history) {\n          entry.owner = 0; entry.url = ''; entry.state.retryable = false; entry.state.retryPending = false;\n          entry.state.canResume = false; entry.state.choosing = false; entry.state.fromHistory = true;\n          if (entry.state.status !== 'completed' && entry.state.status !== 'cancelled') { entry.state.status = 'interrupted'; entry.state.path = ''; entry.state.detail = 'Previous transfer stopped. Download it again from the page; any retained file stays on disk.'; }\n        } else this.entries.delete(id);\n      }\n      this.saveHistory(); this.history?.flush();\n    };"),
    ('src/main/downloads.ts', '  list(owner: number): DownloadState[] {', '''  /** Installed by normal-profile startup only, before any window/transfer exists. */
  setHistory(store: DownloadHistoryStore): void {
    if (this.kind !== 'normal' || this.history || this.owners.size || this.entries.size) throw new Error('Download history cannot be attached now');
    this.history = store;
    for (const record of store.list()) {
      const state: DownloadState = { ...record, id: this.nextId++, detail: record.status === 'interrupted' ? 'Previous transfer did not finish saving. Download it again from the page; any retained file stays on disk.' : 'Saved download history.',
        active: false, fromHistory: true, choosing: false, canResume: false, retryPending: false, retryable: false };
      this.entries.set(state.id, { owner: 0, folder: this.folder, url: '', state });
    }
  }

  historyState(): { saved: boolean; notice: string } { return { saved: this.history?.persistent ?? false, notice: this.history?.notice ?? '' }; }
  flushHistory(): void { this.saveHistory(); this.history?.flush(); }
  private saveHistory(): void { this.history?.schedule(() => [...this.entries.values()].map(entry => entry.state)); }

  clearFinished(owner: number): void {
    if (!this.owners.has(owner)) throw new Error('Unknown download window');
    for (const [id, entry] of this.entries) if (entry.owner === owner && !entry.item && !entry.state.choosing && !entry.staging && entry.retainedId === undefined) {
      clearTimeout(entry.retryTimer); this.entries.delete(id);
    }
    this.flushHistory(); this.owners.get(owner)?.changed();
  }

  pause(owner: number, id: number): void {
    const entry = this.owned(owner, id);
    if (!entry.item || entry.state.status !== 'progressing' || entry.item.isPaused()) throw new Error('This download cannot be paused');
    entry.item.pause(); entry.state.status = entry.item.isPaused() ? 'paused' : 'progressing';
    entry.state.canResume = entry.item.canResume(); this.owners.get(owner)?.changed();
  }

  resume(owner: number, id: number): void {
    const entry = this.owned(owner, id);
    if (!entry.item || !entry.item.canResume() || !entry.item.isPaused() && entry.state.status !== 'interrupted') throw new Error('This download cannot be resumed');
    entry.item.resume(); entry.state.status = entry.item.isPaused() ? 'paused' : 'progressing';
    entry.state.canResume = entry.item.canResume(); this.owners.get(owner)?.changed();
  }

  list(owner: number): DownloadState[] {'''),
    ('src/main/main.ts', "import { BookmarkStore } from './bookmarks';", "import { BookmarkStore } from './bookmarks';\nimport { DownloadHistoryStore } from './download-history';"),
    ('src/main/main.ts', "  const profile = createNormalProfile(startup.shield, 'persist:horizon', app.getPath('userData'));", "  const profile = createNormalProfile(startup.shield, 'persist:horizon', app.getPath('userData'));\n  profile.downloads.setHistory(DownloadHistoryStore.open(app.getPath('userData')));\n  app.on('before-quit', () => profile.downloads.flushHistory());"),
    ('src/main/browser-shell.ts', '      downloads: this.profile.downloads.list(this.downloadOwner),', '      downloadHistory: this.profile.downloads.historyState(),\n      downloads: this.profile.downloads.list(this.downloadOwner),'),
    ('src/main/browser-shell.ts', "      case 'download-cancel': this.profile.downloads.cancel(this.downloadOwner, command.id); break;", "      case 'download-pause': this.profile.downloads.pause(this.downloadOwner, command.id); break;\n      case 'download-resume': this.profile.downloads.resume(this.downloadOwner, command.id); break;\n      case 'download-clear-finished':\n        if (this.openPanel() !== 'downloads') throw new Error('Open Downloads first');\n        this.profile.downloads.clearFinished(this.downloadOwner); break;\n      case 'download-cancel': this.profile.downloads.cancel(this.downloadOwner, command.id); break;"),
    ('src/ui/browser.ts', "[['download-cancel', 'Cancel'], ['download-retry', 'Retry'],", "[['download-pause', 'Pause'], ['download-resume', 'Resume'], ['download-cancel', 'Cancel'], ['download-retry', 'Retry'],"),
    ('src/ui/browser.ts', "    row.querySelector<HTMLButtonElement>('[data-action=\"download-cancel\"]')!.hidden = !download.active;", "    row.querySelector<HTMLButtonElement>('[data-action=\"download-pause\"]')!.hidden = !download.active || download.status !== 'progressing';\n    row.querySelector<HTMLButtonElement>('[data-action=\"download-resume\"]')!.hidden = !download.active || !download.canResume || download.status !== 'paused' && download.status !== 'interrupted';\n    row.querySelector<HTMLButtonElement>('[data-action=\"download-cancel\"]')!.hidden = !download.active;"),
    ('src/ui/browser.ts', "  element('downloads-empty').hidden = state.downloads.length !== 0;", "  element('downloads-empty').hidden = state.downloads.length !== 0;\n  element('download-history-note').textContent = state.profile === 'private' ? 'Private download records are never saved. Files you save stay on disk.' : [state.downloadHistory.saved ? 'Download history is saved locally (last 100, up to 90 days). Active transfers do not resume after restart.' : 'Download history is not saved for this run.', state.downloadHistory.notice].filter(Boolean).join(' ');"),
    ('src/ui/browser.ts', "element('download-folder-reset').addEventListener('click', () => { void command({ action: 'download-folder-reset' }); });", "element('download-folder-reset').addEventListener('click', () => { void command({ action: 'download-folder-reset' }); });\nelement('download-clear-finished').addEventListener('click', () => { void command({ action: 'download-clear-finished' }); });"),
    ('src/ui/index.html', '    <p id="downloads-empty">No downloads in this window.</p>', '    <p id="download-history-note" class="muted" role="status"></p>\n    <button id="download-clear-finished" type="button">Clear finished records (keeps files)</button>\n    <p id="downloads-empty">No downloads in this window.</p>'),
])
