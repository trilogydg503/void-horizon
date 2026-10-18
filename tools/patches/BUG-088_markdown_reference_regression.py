"""Exercise the upstream reference bound, distinguishing references from auto-links."""
from patchlib import apply, ROOT

OLD = r'''test('BUG-088 Markdown reference labels are limited by Unicode code points, including multiline definitions', () => {
  for (const character of ['x', '\u{1f600}']) {
    for (const count of [999, 1000]) {
      const label = character.repeat(count);
      const source = `[${label}]: https://example.com/report\n  \"Title\"\n\n[open][${label}]`;
      const html = markdownToHtml(source, 'https://example.com/');
      assert.equal(html.includes('<a href=\"https://example.com/report\"'), count === 999);
    }
  }
});

'''
NEW = r'''test('BUG-088 Markdown reference labels are limited by Unicode code points, including multiline definitions', () => {
  for (const character of ['x', '\u{1f600}']) {
    for (const count of [999, 1000]) {
      const label = character.repeat(count);
      const source = `[${label}]: https://example.com/report\n  "Title"\n\n[open][${label}]`;
      const html = markdownToHtml(source, 'https://example.com/');
      // An invalid definition's literal URL may be auto-linked; check the reference text.
      assert.equal(/<a\b[^>]*>open<\/a>/.test(html), count === 999);
    }
  }
});

'''
TARGET = 'test/unit/document-convert.test.ts'
ANCHOR = "test('ZIP directory check refuses bombs, ZIP64, encryption and non-ZIP data before decompression', () => {\n"
text = (ROOT / TARGET).read_text(encoding='utf-8')
if OLD in text:
    apply('BUG-088 reference assertion correction', [(TARGET, OLD, NEW)])
else:
    if "test('BUG-088 Markdown reference labels" in text and NEW not in text:
        raise SystemExit('Unexpected existing BUG-088 regression; nothing written')
    apply('BUG-088 Markdown reference regression', [(TARGET, ANCHOR, NEW + ANCHOR)])
