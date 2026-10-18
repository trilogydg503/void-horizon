import assert from 'node:assert/strict';
import { test } from 'node:test';
import { docxToHtml, inspectZip, markdownToHtml, webLink, ZIP_MAX_ENTRIES } from '../../src/main/document-convert';
import { DOCX_MAX_BYTES, renderRich, richCsp, viewerChoice } from '../../src/main/viewer-format';
import { minimalDocx, zip } from '../fixtures/zip';

test('Markdown: raw HTML stays text; only web links and images survive, relative ones resolve to the source', () => {
  const base = 'https://example.com/docs/readme.md';
  const html = markdownToHtml([
    '# Title', '<script>window.__ran = 1</script>', '<img src=x onerror=alert(1)>',
    '[ok](other.md) [abs](https://example.org/x) [js](javascript:alert(1)) [data](data:text/html,x) [file](file:///C:/x)',
    '![pic](img.png) ![bad](javascript:alert(1)) ![inline](data:image/png;base64,AAAA)',
  ].join('\n\n'), base);
  assert.match(html, /<h1>Title<\/h1>/);
  assert.doesNotMatch(html, /<script|<img src="x"/);
  assert.match(html, /&lt;script&gt;window.__ran = 1&lt;\/script&gt;/);
  assert.match(html, /<p>&lt;img src=x onerror=alert\(1\)&gt;<\/p>/);
  assert.match(html, /<a href="https:\/\/example.com\/docs\/other.md">ok<\/a>/);
  assert.match(html, /<a href="https:\/\/example.org\/x">abs<\/a>/);
  assert.doesNotMatch(html, /href="(?:javascript|data|file):/i);
  assert.match(html, /<img src="https:\/\/example.com\/docs\/img.png" alt="pic">/);
  assert.doesNotMatch(html, /src="(?:javascript|data):/i);
  assert.match(html, /<img alt="inline">/, 'a data: image keeps only its alt text');
  // Without a web source (a page-generated file) relative links have nowhere to point.
  assert.doesNotMatch(markdownToHtml('[rel](other.md)', ''), /href=/);
  assert.equal(webLink('https://user:pw@example.com/', ''), undefined);
});

test('BUG-088 Markdown reference labels are limited by Unicode code points, including multiline definitions', () => {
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

test('ZIP directory check refuses bombs, ZIP64, encryption and non-ZIP data before decompression', () => {
  assert.deepEqual(inspectZip(zip([{ name: 'a.txt', data: 'hello' }])), { entries: 1, uncompressed: 5 });
  assert.throws(() => inspectZip(Buffer.from('not a zip at all, just text')), /not a valid Word document/);
  assert.throws(() => inspectZip(zip([{ name: 'a.xml', data: 'x'.repeat(100), declaredSize: 64 * 1024 * 1024 }])), /expands too much/);
  const wide = Array.from({ length: 70 }, (_unused, index) => ({ name: `p${index}.xml`, data: 'x'.repeat(2048 * 1024 / 200 + 1), declaredSize: 2 * 1024 * 1024 }));
  assert.throws(() => inspectZip(zip(wide)), /too large to preview safely/);
  assert.throws(() => inspectZip(zip(Array.from({ length: ZIP_MAX_ENTRIES + 1 }, (_unused, index) => ({ name: `${index}`, data: '' })))), /too many parts/);
  assert.throws(() => inspectZip(zip([{ name: 'a', data: 'x' }], { zip64Count: true })), /ZIP64/);
  assert.throws(() => inspectZip(zip([{ name: 'a', data: 'x', encrypted: true }])), /Encrypted/);
  const truncated = zip([{ name: 'a.txt', data: 'hello' }]);
  assert.throws(() => inspectZip(truncated.subarray(0, truncated.length - 30)), /not a valid Word document/);
});

test('DOCX converts read-only with web hyperlinks; oversize and bomb inputs are refused', async () => {
  const html = await docxToHtml(minimalDocx(['<b>not markup</b> & text', { text: 'Web link', link: 'https://example.com/report' }]));
  assert.match(html, /&lt;b&gt;not markup&lt;\/b&gt; &amp; text/);
  assert.match(html, /<a href="https:\/\/example.com\/report">Web link<\/a>/);
  await assert.rejects(docxToHtml(Buffer.alloc(DOCX_MAX_BYTES + 1)), /too large to preview/);
  await assert.rejects(docxToHtml(zip([{ name: 'word/document.xml', data: 'x'.repeat(4096), declaredSize: 100 * 1024 * 1024 }])), /expands too much/);
});

test('rich documents: routing, image CSP and a reading layout around sanitized output', () => {
  assert.deepEqual(viewerChoice('README.md', 'text/plain', 10), { kind: 'markdown', format: 'Markdown' });
  assert.deepEqual(viewerChoice('notes', 'text/markdown; charset=utf-8', 10), { kind: 'markdown', format: 'Markdown' });
  assert.deepEqual(viewerChoice('report.docx', 'application/octet-stream', 10), { kind: 'docx', format: 'Word document' });
  assert.equal(viewerChoice('old.doc', '', 10)?.kind, 'unsupported');
  assert.match(richCsp('embedded'), /img-src data:;/);
  assert.match(richCsp('web'), /img-src data: https: http:;/);
  for (const mode of ['embedded', 'web'] as const) assert.doesNotMatch(richCsp(mode), /script-src|connect-src|frame-src|unsafe|\*/);
  assert.doesNotMatch(richCsp('embedded'), /https?:/);
  const page = renderRich('<p>clean</p>', '<i>x</i>.md', 'embedded');
  assert.match(page.html, /<article><p>clean<\/p><\/article>/);
  assert.match(page.html, /<title>&#60;i&#62;x&#60;\/i&#62;\.md<\/title>/);
  assert.equal(page.csp, richCsp('embedded'));
});
