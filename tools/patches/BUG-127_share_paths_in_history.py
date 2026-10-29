"""BUG-127: download history keeps `\\\\server\\share\\` file paths across a restart.

localPath() accepted only drive-letter paths, so a file saved under a Windows Downloads
folder located on a network share came back with an empty path (no Show in folder).
Share paths are now kept; device namespaces (`\\\\?\\`, `\\\\.\\`), dot segments, streams
and folder-shaped paths (trailing separator) stay refused.
"""
from patchlib import apply

HISTORY = 'src/main/download-history.ts'
UNIT = 'test/unit/download-history.test.ts'

OLD_LOCAL = """function localPath(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 4096 || /[\\p{Cc}\\p{Cf}]/u.test(raw)) return '';
  if (!/^[A-Za-z]:\\\\[^:]*$/.test(raw) || path.win32.normalize(raw) !== raw) return '';
"""

NEW_LOCAL = """/** A drive-letter or `\\\\server\\share\\` file; never a device namespace, dot segment, stream or folder (BUG-127). */
const RECORDED_FILE = /^(?:[A-Za-z]:|\\\\\\\\(?!\\.{1,2}\\\\)[^\\\\/:*?"<>|]+\\\\(?!\\.{1,2}\\\\)[^\\\\/:*?"<>|]+)\\\\[^:]*[^:\\\\]$/;
function localPath(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 4096 || /[\\p{Cc}\\p{Cf}]/u.test(raw)) return '';
  if (!RECORDED_FILE.test(raw) || path.win32.normalize(raw) !== raw) return '';
"""

UNIT_TEST = """
test('BUG-127: network-share paths survive a restart; device namespaces, dot segments and folders never do', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-download-share-'));
  const now = Date.now(); const file = path.join(dir, DOWNLOAD_HISTORY_FILE);
  const kept = ['\\\\\\\\server\\\\share\\\\dir\\\\report.pdf', '\\\\\\\\DESKTOP-01\\\\Shared Files\\\\a b.txt', '\\\\\\\\server\\\\c$\\\\a.txt', 'C:\\\\Downloads\\\\a.txt'];
  const refused = ['\\\\\\\\?\\\\C:\\\\a.txt', '\\\\\\\\.\\\\pipe\\\\a.txt', '\\\\\\\\..\\\\share\\\\a.txt', '\\\\\\\\server\\\\..\\\\a.txt', '\\\\\\\\server\\\\.\\\\a.txt',
    '\\\\\\\\server\\\\share\\\\..\\\\a.txt', '\\\\\\\\server\\\\share\\\\', '\\\\\\\\server\\\\share', '//server/share/a.txt', '\\\\\\\\server\\\\share/a.txt', '\\\\\\\\server\\\\share\\\\a.txt:stream', 'C:\\\\Downloads\\\\'];
  try {
    fs.writeFileSync(file, JSON.stringify({ schema: 1, entries: [...kept, ...refused].map((saved, id) => ({ ...state(now), id, path: saved })) }));
    const store = DownloadHistoryStore.open(dir, () => now);
    assert.deepEqual(store.list().map(row => row.path), [...kept, ...refused.map(() => '')]);
    store.schedule(() => store.list().map((row, id) => ({ ...state(now), ...row, id }))); store.flush();
    assert.deepEqual(DownloadHistoryStore.open(dir, () => now).list().map(row => row.path).slice(0, kept.length), kept);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
"""

apply('BUG-127_share_paths_in_history', [
    (HISTORY, OLD_LOCAL, NEW_LOCAL),
    # The old expectation that a share path is dropped now uses a device-namespace path.
    (UNIT, "path: '\\\\\\\\server\\\\share\\\\file.exe' }", "path: '\\\\\\\\?\\\\C:\\\\file.exe' }"),
    # Appended after the BUG-125 test so that script's own anchor+test stays contiguous on replay.
    (UNIT, "    assert.equal(DownloadHistoryStore.open(dir, () => now).list()[1]!.status, 'completed');\n  } finally { fs.rmSync(dir, { recursive: true, force: true }); }\n});\n",
     "    assert.equal(DownloadHistoryStore.open(dir, () => now).list()[1]!.status, 'completed');\n  } finally { fs.rmSync(dir, { recursive: true, force: true }); }\n});\n" + UNIT_TEST),
])
