"""Preserve functional YouTube queries through pure and native Share paths."""
from patchlib import apply, ROOT

UNIT = """test('YouTube cleaning preserves search, redirect and embed semantics', () => {
  const cases = [
    ['https://www.youtube.com/results?search_query=ambient+music&si=tracking', 'https://www.youtube.com/results?search_query=ambient+music'],
    ['https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F%3Fx%3D1%26si%3Dkeep&si=tracking', 'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F%3Fx%3D1%26si%3Dkeep'],
    ['https://www.youtube.com/embed/abc?start=30&end=90&autoplay=1&controls=0&si=x#part', 'https://www.youtube.com/embed/abc?start=30&end=90&autoplay=1&controls=0#part'],
    ['https://music.youtube.com/new-route?unknown=one&unknown=two&empty=&feature=share', 'https://music.youtube.com/new-route?unknown=one&unknown=two&empty='],
    ['https://youtu.be/abc?t=42&list=PL1&index=2&unknown=keep&si=x', 'https://youtu.be/abc?t=42&list=PL1&index=2&unknown=keep'],
  ];
  for (const [raw, expected] of cases) assert.equal(cleanShareUrl(raw!), expected, raw);
});

test('YouTube cleaning removes reviewed keys without guessing unknown query semantics', () => {
  assert.equal(cleanShareUrl('https://m.youtube.com/watch?v=abc&start=2&end=8&pp=x&SI=y&utm_source=z&gclid=w#t=2'), 'https://m.youtube.com/watch?v=abc&start=2&end=8#t=2');
  for (const raw of [
    'https://www.youtube.com/results?search_query=ambient+music',
    'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F',
    'https://www.youtube.com/embed/abc?start=30&autoplay=0',
    'https://www.youtube.com/watch?v=abc&future=keep',
    'https://youtu.be/abc?t=30&list=PL1',
    'https://www.youtube.com.attacker.test/results?search_query=x&si=keep&pp=keep&feature=keep',
    'https://notyoutube.com/watch?v=abc&si=keep',
  ]) assert.equal(cleanShareUrl(raw), undefined, raw);
});

"""

NATIVE = """    stage = 'saved YouTube query semantics';
    const youtubeCases = [
      ['https://www.youtube.com/results?search_query=ambient+music&si=tracking', 'https://www.youtube.com/results?search_query=ambient+music'],
      ['https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F&si=tracking', 'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F'],
      ['https://www.youtube.com/embed/abc?start=30&autoplay=0&si=tracking#part', 'https://www.youtube.com/embed/abc?start=30&autoplay=0#part'],
      ['https://music.youtube.com/future?custom=one&custom=two&feature=share', 'https://music.youtube.com/future?custom=one&custom=two'],
    ];
    for (const [raw, expected] of youtubeCases) {
      // Saved-but-unloaded tabs exercise actual Share/IPC without contacting YouTube.
      const saved = browser.tabs.createTab(profile, { activate: false, restore: { url: raw!, title: 'Saved share fixture' } });
      browser.tabs.activate(saved.id, false);
      await command({ action: 'share-panel', open: true });
      await wait(async () => evaluate<boolean>(ui, `document.getElementById('share-url').textContent === ${JSON.stringify(raw)}`));
      assert.equal(saved.restorePending, true);
      assert.ok(['', 'about:blank'].includes(saved.contents.getURL()), 'saved link must not load');
      assert.equal(browser.state().share.url, raw);
      assert.equal(browser.state().share.cleanUrl, expected);
      const count = copied.length;
      await evaluate(ui, "document.getElementById('share-clean').click()");
      await wait(() => copied.length === count + 1);
      assert.equal(copied.at(-1), expected);
      await command({ action: 'share-panel', open: false });
      await browser.tabs.closeTab(saved.id);
    }
    assert.equal(mailed.length, 1, 'clean copying never launches mail');
    pass('saved YouTube search/redirect/embed/unknown queries survive clean copying through native Share (no external navigation)');

"""

# Normalize the initial unexecuted selector draft before checking the whole block.
draft = "document.getElementById('share-page-url').textContent"
hunks = []
if draft in (ROOT / 'test/share/run.ts').read_text(encoding='utf-8'):
    hunks.append(('test/share/run.ts', draft, "document.getElementById('share-url').textContent"))

apply('BUG-085 query preservation regressions', hunks + [
    ('test/unit/page-share.test.ts', "test('email links are mailto: only, with an encoded subject and body', () => {", UNIT + "test('email links are mailto: only, with an encoded subject and body', () => {"),
    ('test/share/run.ts', "    stage = 'blank and document tabs';\n", NATIVE + "    stage = 'blank and document tabs';\n"),
])
