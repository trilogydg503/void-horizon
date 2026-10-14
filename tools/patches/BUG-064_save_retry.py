"""Retain failed selected-destination saves and retry placement through a fresh owned dialog."""
import sys
from patchlib import ROOT, apply

markers = {
    'src/main/downloads.ts': ['saveAgain(owner: number, id: number)', 'private retainForSave(', "phase: 'refused'"],
    'src/shared/browser.ts': ["'save-failed'", "'download-save-again'"],
    'src/main/browser-shell.ts': ["case 'download-save-again':"],
    'src/ui/browser.ts': ['saveAgain.disabled = download.choosing', "'Show retained file'"],
    'test/unit/download-path.test.ts': ["'download-save-again'"],
}
if all(all(marker in (ROOT / file).read_text(encoding='utf-8') for marker in required) for file, required in markers.items()):
    print('BUG-064 retained save retry: 0 changes, feature already present (including later identity guard)')
    sys.exit(0)

apply('BUG-064 retained save retry', [
    ('src/main/downloads.ts', "  | { phase: 'chosen'; folder: string; name: string; replace: boolean; note: string };", "  | { phase: 'chosen'; folder: string; name: string; replace: boolean; note: string }\n  | { phase: 'refused'; note: string };"),
    ('src/main/downloads.ts', '  staging?: string; stagingId?: bigint; transferred?: boolean; choice?: Choice;', '  staging?: string; stagingId?: bigint; transferred?: boolean; choice?: Choice;\n  /** Completed bytes retained after a destination refusal; never discarded on close. */\n  retainedId?: bigint;'),
    ('src/main/downloads.ts', "    if (!entry.state.retryable) throw new Error('This file cannot be requested again; download it again from the page');", "    if (entry.state.status === 'save-failed') throw new Error('Use Save again to save the retained download without requesting it again');\n    if (!entry.state.retryable) throw new Error('This file cannot be requested again; download it again from the page');"),
    ('src/main/downloads.ts', '  reveal(owner: number, id: number): void {', '''  /** Retry only placement, with fresh Windows replacement consent. No network request. */
  saveAgain(owner: number, id: number): void {
    const entry = this.owned(owner, id); const handlers = this.folderOwner(owner);
    if (entry.item || entry.state.choosing || entry.state.status !== 'save-failed') throw new Error('This download does not need a save retry');
    if (entry.retainedId === undefined || fileId(entry.state.path) !== entry.retainedId) throw new Error('The retained download is no longer available');
    entry.choice = { phase: 'waiting' }; entry.transferred = true;
    entry.state.choosing = true; entry.state.detail = 'Choose where to save the retained download. Nothing is requested again.';
    this.pump(owner); handlers.changed();
  }

  reveal(owner: number, id: number): void {'''),
    ('src/main/downloads.ts', "if (entry.state.status !== 'completed' || !entry.state.path || !fs.lstatSync(entry.state.path).isFile())", "if (entry.state.status !== 'completed' && entry.state.status !== 'save-failed' || entry.state.choosing || !entry.state.path || !fs.lstatSync(entry.state.path).isFile())"),
    ('src/main/downloads.ts', "    if (result !== undefined && (result.canceled || !result.filePath)) {\n      entry.choice = { phase: 'declined' };", '''    if (result !== undefined && (result.canceled || !result.filePath)) {
      if (entry.retainedId !== undefined) {
        entry.choice = undefined; entry.state.choosing = false;
        entry.state.detail = 'Save cancelled. The retained download is unchanged; use Save again when ready.';
        owner.changed(); return;
      }
      entry.choice = { phase: 'declined' };'''),
    ('src/main/downloads.ts', '''    entry.choice = this.decide(entry, result?.filePath);
    if (entry.transferred) this.place(entry); else entry.state.detail = this.pendingDetail(entry);''', '''    const choice = this.decide(entry, result?.filePath);
    if (choice.phase === 'refused') this.retainForSave(entry, choice.note);
    else {
      entry.choice = choice;
      if (entry.transferred) this.place(entry); else entry.state.detail = this.pendingDetail(entry);
    }'''),
    ('src/main/downloads.ts', "const fallback = (reason: string): Choice => ({ phase: 'chosen', folder: entry.folder, name: entry.state.name, replace: false, note: `${reason} It is saved in the download folder instead.` });", "const fallback = (reason: string): Choice => entry.retainedId !== undefined\n      ? { phase: 'refused', note: reason }\n      : { phase: 'chosen', folder: entry.folder, name: entry.state.name, replace: false, note: `${reason} It is saved in the download folder instead.` };"),
    ('src/main/downloads.ts', '''    const notes = [choice.note];
    let placed: ReturnType<typeof placeDownload> | undefined;
    try {
      placed = placeDownload(entry.staging!, choice.folder, choice.name, choice.replace);''', '''    const notes = [choice.note];
    const source = entry.staging ?? entry.state.path;
    let placed: ReturnType<typeof placeDownload> | undefined;
    try {
      placed = placeDownload(source, choice.folder, choice.name, choice.replace);'''),
    ('src/main/downloads.ts', '''      notes.push(`It could not be saved in ${choice.folder} (${errorCode(error)}), so it was kept in the download folder.`);
      try { placed = placeDownload(entry.staging!, entry.folder, entry.state.name, false); } catch { placed = undefined; }''', '''      entry.state.name = choice.name;
      this.retainForSave(entry, `Could not save in ${choice.folder} (${errorCode(error)}). Windows may be refusing replacement because the file is open, read-only or access is denied. Close any app using it, or choose another name or folder.`);
      return;'''),
    ('src/main/downloads.ts', '    entry.staging = undefined; entry.stagingId = undefined;\n    entry.state.status = \'completed\';', '    entry.staging = undefined; entry.stagingId = undefined; entry.retainedId = undefined;\n    entry.state.status = \'completed\';'),
    ('src/main/downloads.ts', '  /** Remove only the staging file this manager reserved or received; anything that replaced it stays. */', '''  private retainForSave(entry: Entry, reason: string): void {
    const source = entry.staging ?? entry.state.path;
    entry.retainedId = source ? fileId(source) : undefined;
    entry.state.path = source; entry.state.choosing = false;
    entry.state.status = entry.retainedId === undefined ? 'interrupted' : 'save-failed';
    entry.state.detail = entry.retainedId === undefined ? `${reason} The downloaded file is no longer available.`
      : `${reason} Downloaded bytes are retained at ${source}. Use Save again; nothing will be downloaded again.`;
    // This is now a retained file, not disposable unanswered Save As staging.
    entry.staging = undefined; entry.stagingId = undefined; entry.choice = undefined;
  }

  /** Remove only the staging file this manager reserved or received; anything that replaced it stays. */'''),
    ('src/shared/browser.ts', "  status: 'progressing' | 'completed' | 'cancelled' | 'interrupted';", "  status: 'progressing' | 'completed' | 'cancelled' | 'interrupted' | 'save-failed';"),
    ('src/shared/browser.ts', "  | { action: 'download-cancel' | 'download-retry' | 'download-reveal' |", "  | { action: 'download-cancel' | 'download-retry' | 'download-save-again' | 'download-reveal' |"),
    ('src/shared/browser.ts', "case 'download-cancel': case 'download-retry': case 'download-reveal':", "case 'download-cancel': case 'download-retry': case 'download-save-again': case 'download-reveal':"),
    ('src/main/browser-shell.ts', "      case 'download-reveal': this.profile.downloads.reveal(this.downloadOwner, command.id); break;", "      case 'download-reveal': this.profile.downloads.reveal(this.downloadOwner, command.id); break;\n      case 'download-save-again':\n        if (this.openPanel() !== 'downloads' || this.closing || this.window.isDestroyed()) throw new Error('Open Downloads first');\n        this.profile.downloads.saveAgain(this.downloadOwner, command.id); break;"),
    ('src/ui/browser.ts', "[['download-cancel', 'Cancel'], ['download-retry', 'Retry'], ['download-reveal', 'Show in folder']]", "[['download-cancel', 'Cancel'], ['download-retry', 'Retry'], ['download-save-again', 'Save again…'], ['download-reveal', 'Show in folder']]"),
    ('src/ui/browser.ts', ": download.status} · ${download.received.toLocaleString()}", ": download.status === 'save-failed' ? 'Save failed' : download.status} · ${download.received.toLocaleString()}"),
    ('src/ui/browser.ts', "retry.hidden = !!download.active || download.status === 'completed' || !download.retryable;", "retry.hidden = !!download.active || download.status === 'completed' || download.status === 'save-failed' || !download.retryable;"),
    ('src/ui/browser.ts', '''    row.querySelector<HTMLButtonElement>('[data-action="download-reveal"]')!.hidden = download.status !== 'completed' || download.choosing || !download.path;''', '''    const saveAgain = row.querySelector<HTMLButtonElement>('[data-action="download-save-again"]')!;
    saveAgain.hidden = download.status !== 'save-failed'; saveAgain.disabled = download.choosing;
    const reveal = row.querySelector<HTMLButtonElement>('[data-action="download-reveal"]')!;
    reveal.hidden = download.status !== 'completed' && download.status !== 'save-failed' || download.choosing || !download.path;
    reveal.textContent = download.status === 'save-failed' ? 'Show retained file' : 'Show in folder';'''),
    ('test/unit/download-path.test.ts', "['download-cancel', 'download-retry', 'download-reveal']", "['download-cancel', 'download-retry', 'download-save-again', 'download-reveal']"),
])
