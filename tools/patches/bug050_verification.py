"""Update executable audit outcomes and verify both repairs inside rebuilt ASARs."""
from patchlib import apply

apply('BUG-050 verification', [
    ('tools/audit-2026-10-11.mjs', 'readerLimit: 4 * 1024 * 1024,', 'formerReaderLimit: 4 * 1024 * 1024,'),
    ('tools/audit-2026-10-11.mjs', 'readerLimit: 8 * 1024 * 1024,', 'formerReaderLimit: 8 * 1024 * 1024,'),
    ('tools/audit-2026-10-11.mjs', "  assert.equal(recovered.size, 0);\n  results.push({ bug: 'BUG-050', area: 'bookmarks', outcome: 'REPRODUCED',", "  assert.equal(recovered.size, count + 2);\n  results.push({ bug: 'BUG-050', area: 'bookmarks', outcome: 'PASS',"),
    ('tools/audit-2026-10-11.mjs', "  assert.equal(recovered.size, 0);\n  results.push({ bug: 'BUG-050', area: 'history', outcome: 'REPRODUCED',", "  assert.equal(recovered.size, count + 1);\n  results.push({ bug: 'BUG-050', area: 'history', outcome: 'PASS',"),
    ('test/packaged/run.ts', "'out/src/main/shield/pipeline.js'])", "'out/src/main/shield/pipeline.js', 'out/src/main/bookmarks.js', 'out/src/main/history.js', 'out/src/main/json-file.js'])"),
    ('test/packaged/run.ts', 'assert.equal(native.passed, 15);', 'assert.equal(native.passed, 17);'),
    ('test/packaged/native.ts', "import { BookmarkStore } from '../../src/main/bookmarks';", "import { BookmarkStore } from '../../src/main/bookmarks';\nimport { HistoryStore } from '../../src/main/history';"),
    ('test/packaged/native.ts', "    stage = 'packaged download';", """    stage = 'BUG-050 packaged library capacity';
    const capacity = path.join(DATA, 'capacity');
    const longUrl = (index: number): string => `https://capacity.example/${index}?q=${'x'.repeat(1980)}`;
    const longTitle = '\\ud800😀"\\\\'.repeat(75);
    const largeBookmarks = BookmarkStore.open(capacity);
    assert.equal(largeBookmarks.importEntries(Array.from({ length: 5000 }, (_, index) => ({ url: longUrl(index), title: longTitle }))), 5000);
    assert.ok(fs.statSync(path.join(capacity, 'bookmarks.json')).size > 4 * 1024 * 1024);
    assert.equal(BookmarkStore.open(capacity).size, 5000);
    const largeHistory = HistoryStore.open(capacity);
    for (let index = 0; index < 5000; index++) largeHistory.record(index, longUrl(index), longTitle);
    largeHistory.flush();
    assert.ok(fs.statSync(path.join(capacity, 'history.json')).size > 8 * 1024 * 1024);
    assert.equal(HistoryStore.open(capacity).size, 5000);
    pass('BUG-050 packaged 5000-entry Unicode libraries reopen intact above the old byte limits');
    stage = 'packaged download';"""),
    ('test/packaged/native.ts', "    stage = 'packaged web Retry';", """    stage = 'BUG-048 packaged sanitized collision';
    const protectedFile = path.join(chosen, 'report.txt');
    fs.writeFileSync(protectedFile, 'existing fixture must survive');
    const saveBeforeCollision = dialog.showSaveDialog.bind(dialog);
    let selectedName = 'ｒｅｐｏｒｔ.txt';
    dialog.showSaveDialog = (...args: unknown[]) => {
      assert.equal(args[0], shell.window);
      return Promise.resolve({ canceled: false, filePath: path.join(chosen, selectedName) });
    };
    try {
      profile.downloads.setAskWhereToSave(true);
      for (const transformed of [true, false]) {
        selectedName = transformed ? 'ｒｅｐｏｒｔ.txt' : 'report.txt';
        const before = downloadRows().length;
        tab.contents.downloadURL(`http://127.0.0.1:${address.port}/file`);
        await wait(() => downloadRows().length > before && latest().status === 'completed' && !latest().choosing);
        assert.equal(path.basename(latest().path), transformed ? 'report (1).txt' : 'report.txt');
        assert.equal(fs.readFileSync(protectedFile, 'utf8'), transformed ? 'existing fixture must survive' : 'VOID HORIZON packaged download fixture');
        assert.equal(fs.readFileSync(latest().path, 'utf8'), 'VOID HORIZON packaged download fixture');
        assert.match(fs.readFileSync(`${latest().path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
      }
    } finally { dialog.showSaveDialog = saveBeforeCollision; profile.downloads.setAskWhereToSave(false); }
    pass('BUG-048 packaged normalized collision preserves the original; unchanged replacement and zone marking work (picker stubbed)');

    stage = 'packaged web Retry';"""),
])
