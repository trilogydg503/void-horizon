"""BUG-123: history completion offers the site until the input reaches a path.

Typing a hostname completed the newest deep URL (a video timestamp, a search
query). Now only site roots are offered while the input is inside the host, an
exactly typed visited host stays as typed, and full URLs follow once a path
character is typed.
"""
from patchlib import apply

OLD_COMPLETE = """  /** Most recent eligible URL prefix; no writes or refresh of retention while typing. */
  complete(input: string): AddressCompletion | null {
    const oldest = this.now() - HISTORY_DAYS * DAY;
    const seen = new Set<string>();
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i]!;
      if (entry.visitedAt < oldest || seen.has(entry.url)) continue;
      seen.add(entry.url);
      const result = completeBookmark(input, [entry.url]);
      if (result) return result;
    }
    return null;
  }
"""

NEW_COMPLETE = """  /**
   * Site first (BUG-123). Until the input reaches past the host, only the most recent
   * matching site root is offered, never a deeper page or query, and a host typed
   * exactly as visited stays as typed. Then the most recent matching full URL.
   * No writes or refresh of retention while typing.
   */
  complete(input: string): AddressCompletion | null {
    const oldest = this.now() - HISTORY_DAYS * DAY;
    const site = !/\\/./.test(input.replace(/^[a-z][a-z\\d+.-]*:\\/\\//i, ''));
    const typed = input.replace(/\\/$/, '').toLowerCase();
    const seen = new Set<string>();
    let best: AddressCompletion | null = null;
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i]!;
      if (entry.visitedAt < oldest) continue;
      let candidate = entry.url;
      if (site) {
        const url = new URL(entry.url);
        const bare = url.origin.slice(url.protocol.length + 2);
        if ([url.origin, bare, bare.replace(/^www\\./, '')].includes(typed)) return null;
        candidate = `${url.origin}/`;
      }
      if (best || seen.has(candidate)) continue;
      seen.add(candidate);
      best = completeBookmark(input, [candidate]);
      if (best && !site) return best;
    }
    return best;
  }
"""

OLD_UNIT = """    store.record(1, 'https://example.com/old', 'Old'); now++;
    store.record(2, 'https://example.com/new', 'New');
    assert.equal(store.complete('ex')?.url, 'https://example.com/new');
    store.remove(store.search('', 10)[0]!.id);
    assert.equal(store.complete('ex')?.url, 'https://example.com/old');
"""

NEW_UNIT = """    store.record(1, 'https://example.com/page-old', 'Old'); now++;
    store.record(2, 'https://example.com/page-new', 'New');
    assert.equal(store.complete('example.com/p')?.url, 'https://example.com/page-new');
    store.remove(store.search('', 10)[0]!.id);
    assert.equal(store.complete('example.com/p')?.url, 'https://example.com/page-old');
"""

UNIT_ANCHOR = "test('history completion ranks recent eligible URLs and respects deletion, clear and expiry', () => {"

NEW_UNIT_TEST = """test('BUG-123 history completion offers the site until the input reaches a path', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-history-site-'));
  let now = Date.now(); const store = HistoryStore.open(directory, () => now);
  const visit = (tab: number, url: string): void => { store.record(tab, url, 'Page'); now++; };
  try {
    visit(1, 'https://youtube.community/');
    visit(2, 'https://www.youtube.com/');
    visit(2, 'https://www.youtube.com/watch?v=abc&t=42');
    visit(3, 'https://duckduckgo.com/?q=private+words');
    visit(4, 'https://example.com/account/settings');
    visit(5, 'http://plain.test:8080/x?y=1');
    assert.deepEqual(store.complete('you'), { text: 'youtube.com', url: 'https://www.youtube.com/' });
    assert.deepEqual(store.complete('YouTube.c'), { text: 'YouTube.com', url: 'https://www.youtube.com/' });
    assert.equal(store.complete('youtube.com'), null, 'an exactly typed visited host is never extended');
    assert.equal(store.complete('youtube.com/'), null);
    assert.equal(store.complete('https://www.youtube.com'), null);
    assert.equal(store.complete('youtube.com/w')?.url, 'https://www.youtube.com/watch?v=abc&t=42');
    assert.deepEqual(store.complete('duck'), { text: 'duckduckgo.com', url: 'https://duckduckgo.com/' }, 'no earlier query from a hostname');
    assert.equal(store.complete('duckduckgo.com/?')?.url, 'https://duckduckgo.com/?q=private+words');
    assert.deepEqual(store.complete('exa'), { text: 'example.com', url: 'https://example.com/' });
    assert.equal(store.complete('example.com/'), null);
    assert.equal(store.complete('example.com/a')?.url, 'https://example.com/account/settings');
    assert.deepEqual(store.complete('plain'), { text: 'plain.test:8080', url: 'http://plain.test:8080/' });
    assert.equal(store.complete('plain.test:8080'), null);
    visit(6, 'http://hidden.onion/');
    assert.equal(store.complete('hid'), null);
  } finally { store.flush(); fs.rmSync(directory, { recursive: true, force: true }); }
});

test('history completion ranks recent eligible URLs and respects deletion, clear and expiry', () => {"""

OLD_NATIVE = """    await clear(); await type('cdn.local');
    await wait(async () => (await field()).value === historyUrl.slice('http://'.length));
    assert.deepEqual(fs.readFileSync(path.join(directory, 'history.json')), savedHistory);
    assert.equal(fixture.observed.length, requestCount);
    assert.equal(music.contents.isCurrentlyAudible(), true);
    await key('Return');
    await wait(() => shell.tabs.active!.contents.getURL() === historyUrl && !shell.tabs.active!.contents.isLoading());
    pass('history-only URL completion makes no request or write until Enter submits the exact address');
"""

NEW_NATIVE = """    const cdnSite = fixture.origin('cdn').slice('http://'.length);
    await clear(); await type('cdn.local');
    await wait(async () => (await field()).value === cdnSite);
    assert.equal(await lookup(cdnSite), null, 'BUG-123: an exactly typed visited host is not extended');
    assert.equal(await lookup(`${cdnSite}/`), null);
    await clear(); await type(`${cdnSite}/b`);
    await wait(async () => (await field()).value === historyUrl.slice('http://'.length));
    assert.deepEqual(fs.readFileSync(path.join(directory, 'history.json')), savedHistory);
    assert.equal(fixture.observed.length, requestCount);
    assert.equal(music.contents.isCurrentlyAudible(), true);
    await key('Return');
    await wait(() => shell.tabs.active!.contents.getURL() === historyUrl && !shell.tabs.active!.contents.isLoading());
    pass('BUG-123: history completion offers the site from a hostname, the exact address once a path is typed; no request or write until Enter');
"""

apply('BUG-123_history_site_first', [
    ('src/main/history.ts', OLD_COMPLETE, NEW_COMPLETE),
    ('test/unit/history-completion.test.ts', OLD_UNIT, NEW_UNIT),
    ('test/unit/history-completion.test.ts', UNIT_ANCHOR, NEW_UNIT_TEST),
    ('test/autocomplete/run.ts', OLD_NATIVE, NEW_NATIVE),
])
