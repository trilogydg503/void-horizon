"""BUG-126: Show in folder for a moved or deleted file explains itself and stops being offered.

reveal() ran fs.lstatSync() on the saved path; a missing file threw ENOENT, which the
UI showed only as the transient "Browser command failed.", and the row kept offering
the button forever (also after restart). The check is now asynchronous. A file whose
drive or share answers without it is reported as moved/deleted and its path is cleared
(saved to history); a drive or share that does not answer keeps the path and says it
is unavailable. A retained save-failed file follows the existing retained-file rule.
"""
from patchlib import apply

DOWNLOADS = 'src/main/downloads.ts'
SHELL = 'src/main/browser-shell.ts'
NATIVE = 'test/download-resume/run.ts'

FILE_ID = """  try { const stat = fs.lstatSync(file, { bigint: true }); return stat.isFile() ? stat.ino : undefined; } catch { return undefined; }
}
"""

RECORDED = FILE_ID + """
const MOVED = 'The file is no longer at its saved location; it was moved, renamed or deleted.';
const UNREACHABLE = 'The drive or network share holding this file is not available right now. Try Show in folder again once it is connected.';
/** A recorded file is there, gone (its drive or share answers without it), or unreachable right now. */
async function recordedFile(file: string): Promise<'file' | 'missing' | 'unavailable'> {
  try { return (await fs.promises.lstat(file)).isFile() ? 'file' : 'missing'; } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT' && code !== 'ENOTDIR') return 'unavailable';
  }
  try { await fs.promises.stat(path.win32.parse(file).root); return 'missing'; } catch { return 'unavailable'; }
}
"""

OLD_REVEAL = """  reveal(owner: number, id: number): void {
    const entry = this.owned(owner, id);
    if (entry.state.status !== 'completed' && entry.state.status !== 'save-failed' || entry.state.choosing || !entry.state.path || !fs.lstatSync(entry.state.path).isFile()) throw new Error('The completed file is no longer available');
    shell.showItemInFolder(entry.state.path);
  }
"""

NEW_REVEAL = """  /** A moved or deleted file is explained and no longer offered; an offline drive keeps its location (BUG-126). */
  async reveal(owner: number, id: number): Promise<void> {
    const entry = this.owned(owner, id); const file = entry.state.path;
    if (entry.state.status !== 'completed' && entry.state.status !== 'save-failed' || entry.state.choosing || !file) throw new Error('The completed file is no longer available');
    const found = await recordedFile(file);
    // The row can change, be cleared, or lose its window while Windows answers.
    if (this.entries.get(id) !== entry || entry.owner !== owner || entry.state.path !== file) throw new Error('The completed file is no longer available');
    if (found === 'file') { shell.showItemInFolder(file); return; }
    if (found === 'unavailable') entry.state.detail = UNREACHABLE;
    else if (entry.state.status === 'save-failed') this.retainedAvailable(entry);
    else { entry.state.path = ''; entry.state.detail = MOVED; }
    this.owners.get(owner)?.changed();
  }
"""

OLD_SPAWN = """    await close(other); await close(shell); profile.downloads.flushHistory();
    const beforeRestart = requests.length;
"""

NEW_SPAWN = """    await close(other); await close(shell); profile.downloads.flushHistory();
    // BUG-126: two more completed records, one deleted, one on a drive letter that does not exist.
    const savedHistory = JSON.parse(fs.readFileSync(historyFile, 'utf8')) as { schema: number; entries: Array<Record<string, unknown>> };
    const keptRecord = savedHistory.entries.find(entry => entry.status === 'completed')!;
    const offlineDrive = [...'ZYXWVUTSRQPONMLKJIHGFED'].find(letter => !fs.existsSync(`${letter}:\\\\`));
    assert.ok(keptRecord && offlineDrive, 'a completed record and an unused drive letter');
    savedHistory.entries.push({ ...keptRecord, name: 'gone.txt', path: path.join(temporary, 'downloads', 'gone.txt') },
      { ...keptRecord, name: 'offline.txt', path: `${offlineDrive}:\\\\VOID HORIZON\\\\offline.txt` });
    fs.writeFileSync(historyFile, JSON.stringify(savedHistory));
    const beforeRestart = requests.length;
"""

OLD_CHILD = """    assert.equal(rows.length, 3); assert.ok(rows.every(r => r.fromHistory && !r.active && !r.retryable && !r.canResume));
    const completed = rows.find(r => r.status === 'completed')!; assert.ok(completed);
    const bytes = fs.readFileSync(completed.path);
    assert.ok(rows.some(r => r.status === 'interrupted'));
    await shell.command({ action: 'download-reveal', id: completed.id }); assert.equal(revealed, completed.path);
"""

NEW_CHILD = """    assert.equal(rows.length, 5); assert.ok(rows.every(r => r.fromHistory && !r.active && !r.retryable && !r.canResume));
    const completed = rows.find(r => r.status === 'completed')!; assert.ok(completed);
    const bytes = fs.readFileSync(completed.path);
    assert.ok(rows.some(r => r.status === 'interrupted'));
    await shell.command({ action: 'download-reveal', id: completed.id }); assert.equal(revealed, completed.path);
    // BUG-126: a deleted file is explained and forgotten; an offline drive keeps its location.
    const gone = rows.find(r => r.name === 'gone.txt')!; const offline = rows.find(r => r.name === 'offline.txt')!;
    revealed = '';
    await shell.command({ action: 'download-reveal', id: gone.id }); await shell.command({ action: 'download-reveal', id: offline.id });
    const row = (id: number): DownloadState => shell.state().downloads.find(r => r.id === id)!;
    assert.equal(revealed, ''); assert.equal(row(gone.id).path, ''); assert.match(row(gone.id).detail, /no longer at its saved location/);
    assert.equal(row(offline.id).path, offline.path); assert.match(row(offline.id).detail, /not available right now/);
    const button = (id: number): string => `document.querySelector('[data-id="${id}"] [data-action=download-reveal]').hidden`;
    await wait(async () => await js<boolean>(shell.ui.webContents, button(gone.id)) && !await js<boolean>(shell.ui.webContents, button(offline.id)));
    assert.match(await js<string>(shell.ui.webContents, `document.querySelector('[data-id="${gone.id}"] [data-field=detail]').textContent`), /moved, renamed or deleted/);
    profile.downloads.flushHistory();
    const reopened = DownloadHistoryStore.open(directory).list();
    assert.equal(reopened.find(r => r.name === 'gone.txt')!.path, ''); assert.equal(reopened.find(r => r.name === 'offline.txt')!.path, offline.path);
"""

apply('BUG-126_reveal_missing_file', [
    (DOWNLOADS, FILE_ID, RECORDED),
    (DOWNLOADS, OLD_REVEAL, NEW_REVEAL),
    (SHELL, "      case 'download-reveal': this.profile.downloads.reveal(this.downloadOwner, command.id); break;",
     "      case 'download-reveal': await this.profile.downloads.reveal(this.downloadOwner, command.id); break;"),
    (NATIVE, OLD_SPAWN, NEW_SPAWN),
    (NATIVE, OLD_CHILD, NEW_CHILD),
    (NATIVE, """    await wait(async () => await js<number>(shell.ui.webContents, "document.querySelectorAll('#download-list article').length") === 3);""",
     """    await wait(async () => await js<number>(shell.ui.webContents, "document.querySelectorAll('#download-list article').length") === 5);"""),
    (NATIVE, "    console.log('PASS [download-resume-child] new process loads history without transfers; reveal is explicit; clear keeps files');",
     "    console.log('PASS [download-resume-child] new process loads history without transfers; reveal is explicit; a deleted file is explained and forgotten, an offline drive kept; clear keeps files');"),
])
