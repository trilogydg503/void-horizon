from patchlib import apply

apply('feature_history_completion', [
    ('src/main/history.ts', "import { LIBRARY_MAX_BYTES, libraryTitle, libraryUrl } from './bookmarks';",
     "import { LIBRARY_MAX_BYTES, libraryTitle, libraryUrl } from './bookmarks';\nimport { completeBookmark } from './bookmark-completion';\nimport type { AddressCompletion } from '../shared/browser';"),
    ('src/main/history.ts', '  remove(id: number): void {',
     "  /** Most recent eligible URL prefix; no writes or refresh of retention while typing. */\n  complete(input: string): AddressCompletion | null {\n    const oldest = this.now() - HISTORY_DAYS * DAY;\n    const seen = new Set<string>();\n    for (let i = this.entries.length - 1; i >= 0; i--) {\n      const entry = this.entries[i]!;\n      if (entry.visitedAt < oldest || seen.has(entry.url)) continue;\n      seen.add(entry.url);\n      const result = completeBookmark(input, [entry.url]);\n      if (result) return result;\n    }\n    return null;\n  }\n\n  remove(id: number): void {"),
    ('src/main/browser-shell.ts',
     '(input) => this.library ? completeBookmark(input, this.library.bookmarks.list().map((item) => item.url)) : null);',
     '(input) => this.library ? completeBookmark(input, this.library.bookmarks.list().map((item) => item.url)) ?? this.library.history.complete(input) : null);'),
    ('src/shared/browser.ts', '/** Local saved-bookmark lookup; private windows return null. */',
     '/** Local bookmark/history URL lookup; private windows return null. */'),
    ('test/autocomplete/run.ts', '    // A real DOM controller with deferred replies lets races be tested without production delays or IPC seams.',
     """    const historyUrl = `${fixture.origin('cdn')}/basic.html?t=history-complete`;
    library.history.record(9999, historyUrl, 'History-only page'); library.history.flush();
    const requestCount = fixture.observed.length;
    const savedHistory = fs.readFileSync(path.join(directory, 'history.json'));
    await clear(); await type('cdn.local');
    await wait(async () => (await field()).value === historyUrl.slice('http://'.length));
    assert.deepEqual(fs.readFileSync(path.join(directory, 'history.json')), savedHistory);
    assert.equal(fixture.observed.length, requestCount);
    assert.equal(music.contents.isCurrentlyAudible(), true);
    await key('Return');
    await wait(() => shell.tabs.active!.contents.getURL() === historyUrl && !shell.tabs.active!.contents.isLoading());
    pass('history-only URL completion makes no request or write until Enter submits the exact address');
    await command({ action: 'history-clear' });
    assert.equal(await js(ui, "window.horizon.completeAddress('cdn.local')"), null);
    assert.ok(await js(ui, "window.horizon.completeAddress('you')"), 'bookmarks survive Clear history');
    pass('cleared history disappears immediately from completion while bookmark predictions remain');

    // A real DOM controller with deferred replies lets races be tested without production delays or IPC seams."""),
])
