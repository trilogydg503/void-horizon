"""BUG-125: download history is written only when a saved record changes.

Every progress tick scheduled a save, and flush() rewrote downloads.json once a second
for the whole transfer. A running (progressing/paused) row now saves no live byte
count, and flush() skips the write when the rows equal what this run last wrote.
The first flush of a run still writes, so expired rows are still pruned on disk.
"""
from patchlib import apply

HISTORY = 'src/main/download-history.ts'
UNIT = 'test/unit/download-history.test.ts'
NATIVE = 'test/download-resume/run.ts'

OLD_FLUSH = """    const before = this.notice;
    const rows = this.pending().map(row => normalize(row, this.now())).filter((row): row is DownloadRecord => !!row).slice(-MAX_DOWNLOAD_HISTORY);
    try {
      // No backup: clearing a download record must not leave a second saved history.
      if (this.clearPending) for (const name of asideCopies(this.directory, 'downloads')) fs.rmSync(path.join(this.directory, name), { force: true });
      writeJsonAtomic(path.join(this.directory, DOWNLOAD_HISTORY_FILE), { schema: 1, entries: rows }, undefined, MAX_BYTES);
      this.records = rows; this.pending = undefined; this.writeError = ''; this.clearPending = false;
"""

NEW_FLUSH = """    const before = this.notice;
    // A live byte count is not history: a running transfer is saved as it starts and ends (BUG-125).
    const rows = this.pending().map(row => row.status === 'progressing' || row.status === 'paused' ? { ...row, received: 0 } : row)
      .map(row => normalize(row, this.now())).filter((row): row is DownloadRecord => !!row).slice(-MAX_DOWNLOAD_HISTORY);
    const text = JSON.stringify(rows);
    if (text === this.written && !this.clearPending) { this.records = rows; this.pending = undefined; return; }
    try {
      // No backup: clearing a download record must not leave a second saved history.
      if (this.clearPending) for (const name of asideCopies(this.directory, 'downloads')) fs.rmSync(path.join(this.directory, name), { force: true });
      writeJsonAtomic(path.join(this.directory, DOWNLOAD_HISTORY_FILE), { schema: 1, entries: rows }, undefined, MAX_BYTES);
      this.records = rows; this.pending = undefined; this.writeError = ''; this.clearPending = false; this.written = text;
"""

UNIT_TEST = """
test('BUG-125: progress ticks and pause never rewrite the file; real record changes still do', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-download-churn-'));
  const now = Date.now(); const file = path.join(dir, DOWNLOAD_HISTORY_FILE);
  const rows = (received: number, status: DownloadState['status']): DownloadState[] => [state(now), { ...state(now, status), id: 2, name: 'live.bin', received, path: '' }];
  try {
    const store = DownloadHistoryStore.open(dir, () => now);
    store.schedule(() => rows(10, 'progressing')); store.flush();
    assert.equal((JSON.parse(fs.readFileSync(file, 'utf8')) as { entries: DownloadState[] }).entries[1]!.received, 0, 'a running transfer saves no live byte count');
    fs.writeFileSync(file, 'untouched');
    for (const [received, status] of [[5000, 'progressing'], [9000, 'paused'], [12000, 'progressing']] as const) { store.schedule(() => rows(received, status)); store.flush(); }
    assert.equal(fs.readFileSync(file, 'utf8'), 'untouched', 'progress, pause and resume alone write nothing');
    store.schedule(() => rows(512, 'completed')); store.flush();
    const saved = (JSON.parse(fs.readFileSync(file, 'utf8')) as { entries: DownloadState[] }).entries[1]!;
    assert.equal(saved.status, 'completed'); assert.equal(saved.received, 512);
    assert.equal(DownloadHistoryStore.open(dir, () => now).list()[1]!.status, 'completed');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
"""

OLD_PAUSE = """    await wait(() => latest().status === 'paused'); await delay(150);
    const pausedAt = latest().received; await delay(250); assert.equal(latest().received, pausedAt);
    assert.equal(latest().canResume, true);
"""

NEW_PAUSE = """    await wait(() => latest().status === 'paused'); await delay(150);
    const pausedAt = latest().received; await delay(250); assert.equal(latest().received, pausedAt);
    assert.equal(latest().canResume, true);
    // Past the save timer armed by the last progress tick: the old code rewrote here.
    await delay(1100); assert.equal(saved(), startSaved, 'progress and pause did not rewrite saved history (BUG-125)');
"""

apply('BUG-125_history_write_on_change', [
    (HISTORY, "  private changed: (() => void) | undefined;\n",
     "  private changed: (() => void) | undefined;\n  /** Rows this run last wrote; the first flush of a run always writes. */\n  private written: string | undefined;\n"),
    (HISTORY, OLD_FLUSH, NEW_FLUSH),
    (UNIT, "    assert.throws(() => parseCommand({ action: 'download-resume', id: 1, path: 'C:/secret' }));\n  } finally { fs.rmSync(dir, { recursive: true, force: true }); }\n});\n",
     "    assert.throws(() => parseCommand({ action: 'download-resume', id: 1, path: 'C:/secret' }));\n  } finally { fs.rmSync(dir, { recursive: true, force: true }); }\n});\n" + UNIT_TEST),
    (NATIVE, "    await wait(() => latest()?.received > 65536);\n    const id = latest().id;\n",
     "    await wait(() => latest()?.received > 65536);\n    const id = latest().id;\n"
     "    // The new row is saved once (1-second timer); the rest of the 2 MB transfer must not rewrite it.\n"
     "    const historyFile = path.join(directory, DOWNLOAD_HISTORY_FILE);\n"
     "    const saved = (): string => { const stat = fs.statSync(historyFile, { bigint: true }); return `${stat.ino}:${stat.mtimeNs}`; };\n"
     "    await wait(() => { try { return fs.readFileSync(historyFile, 'utf8').includes('range.bin'); } catch { return false; } }); const startSaved = saved();\n"),
    (NATIVE, OLD_PAUSE, NEW_PAUSE),
])
