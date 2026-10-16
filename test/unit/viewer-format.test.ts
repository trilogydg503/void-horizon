import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { copyDownload } from '../../src/main/download-path';
import {
  decodeText, escapeHtml, JSON_PRETTY_BYTES, pdfAsDownload, renderStatus, renderText, renderUnsupported, TEXT_DISPLAY_BYTES,
  VIEWER_CSP, VIEWER_MAX_BYTES, viewerChoice,
} from '../../src/main/viewer-format';

test('viewer routing: the extension decides; MIME only for names without one', () => {
  assert.deepEqual(viewerChoice('report.csv', 'application/octet-stream', 10), { kind: 'text', format: 'CSV' });
  assert.deepEqual(viewerChoice('data.JSON', '', -1), { kind: 'text', format: 'JSON' });
  for (const name of ['a.txt', 'b.log', 'c.xml']) assert.equal(viewerChoice(name, '', 0)?.kind, 'text', name);
  assert.deepEqual(viewerChoice('budget.xlsx', 'text/plain', 10), { kind: 'unsupported', format: 'Excel workbook' });
  assert.equal(viewerChoice('deck.pptx', '', 10)?.kind, 'unsupported');
  // A mislabelled installer or archive is never diverted into a document view.
  for (const name of ['setup.exe', 'tool.msi', 'archive.zip', 'script.ps1', 'page.html', 'image.svg'])
    assert.equal(viewerChoice(name, 'text/plain', 10), undefined, name);
  assert.deepEqual(viewerChoice('download', 'text/csv; charset=utf-8', 10), { kind: 'text', format: 'CSV' });
  assert.equal(viewerChoice('download', 'application/octet-stream', 10), undefined);
  assert.deepEqual(viewerChoice('paper.PDF', 'application/octet-stream', 10), { kind: 'pdf', format: 'PDF' });
  assert.deepEqual(viewerChoice('download', 'application/pdf', 10), { kind: 'pdf', format: 'PDF' });
  assert.equal(viewerChoice('setup.exe', 'application/pdf', 10), undefined);
  // Formats with later sub-slices keep the normal download path for now.
  for (const name of ['letter.docx', 'notes.md']) assert.equal(viewerChoice(name, '', 10), undefined, name);
  assert.equal(viewerChoice('huge.csv', '', VIEWER_MAX_BYTES + 1), undefined);
  assert.equal(viewerChoice('exact.csv', '', VIEWER_MAX_BYTES)?.kind, 'text');
});

test('viewer pages: strict CSP without scripts, frames, forms or remote loads', () => {
  assert.match(VIEWER_CSP, /^default-src 'none'; style-src 'sha256-[A-Za-z0-9+/=]+'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'$/);
  assert.doesNotMatch(VIEWER_CSP, /script-src|unsafe|https?:|\*/);
  const html = renderText(Buffer.from('<script>alert(1)</script>\n"quoted" & \'single\''), 46, '<img src=x onerror=alert(1)>.txt', 'Text');
  assert.doesNotMatch(html, /<script>|<img/);
  assert.match(html, /&#60;script&#62;alert\(1\)&#60;\/script&#62;/);
  assert.match(html, /<title>&#60;img src=x onerror=alert\(1\)&#62;\.txt<\/title>/);
  assert.equal((html.match(/<style>/g) ?? []).length, 1);
  assert.match(html, /http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;;/);
  for (const page of [renderUnsupported('<b>x</b>.xlsx', 'Excel workbook', 2048), renderStatus('<i>n</i>', '<h1>', '<p>')]) {
    assert.doesNotMatch(page, /<b>x|<i>n|<h1><h1>|<p><p>/);
  }
  assert.equal(escapeHtml(`<>&"'`), '&#60;&#62;&#38;&#34;&#39;');
});

test('viewer text: BOM decoding, replacement characters, truncation and JSON pretty-printing', () => {
  assert.deepEqual(decodeText(Buffer.from([0xef, 0xbb, 0xbf, 0x68, 0x69])), { text: 'hi', encoding: 'UTF-8' });
  assert.deepEqual(decodeText(Buffer.from([0xff, 0xfe, 0x68, 0x00, 0x69, 0x00])), { text: 'hi', encoding: 'UTF-16 LE' });
  assert.deepEqual(decodeText(Buffer.from([0xfe, 0xff, 0x00, 0x68, 0x00, 0x69])), { text: 'hi', encoding: 'UTF-16 BE' });
  assert.equal(decodeText(Buffer.from([0x61, 0xff, 0x62])).text, 'a�b');
  const json = Buffer.from('{"b":[1,2],"a":"<x>"}');
  assert.match(renderText(json, json.length, 'd.json', 'JSON'), /\{\n {2}&#34;b&#34;: \[\n {4}1,/);
  const broken = Buffer.from('{"a":');
  assert.match(renderText(broken, broken.length, 'd.json', 'JSON'), /could not be parsed[\s\S]*\{&#34;a&#34;:/);
  const deep = Buffer.from('['.repeat(200000));
  assert.match(renderText(deep, deep.length, 'deep.json', 'JSON'), /could not be parsed/);
  // A prefix of a larger file is shown as received; JSON over the cap is never parsed.
  const prefix = Buffer.alloc(TEXT_DISPLAY_BYTES, 0x61);
  const large = renderText(prefix, TEXT_DISPLAY_BYTES * 3, 'big.log', 'Log');
  assert.match(large, /Showing the first 2\.0 MB of 6\.0 MB\. Download saves the whole file\./);
  const big = Buffer.from(`[${'1,'.repeat(JSON_PRETTY_BYTES / 2)}1]`);
  assert.doesNotMatch(renderText(big, big.length, 'big.json', 'JSON'), /\[\n/);
});

test('top-level PDF responses become downloads; frames, errors and attachments are unchanged', () => {
  const pdf = { url: 'https://example.com/a.pdf', resourceType: 'mainFrame', statusCode: 200, responseHeaders: { 'Content-Type': ['application/pdf'] } };
  assert.deepEqual(pdfAsDownload(pdf, {}).responseHeaders, { 'Content-Type': ['application/pdf'], 'Content-Disposition': ['attachment'] });
  const named = { ...pdf, responseHeaders: { 'content-type': ['application/pdf; qs=1'], 'content-disposition': ['inline; filename="x.pdf"'] } };
  assert.deepEqual(pdfAsDownload(named, {}).responseHeaders, { 'content-type': ['application/pdf; qs=1'], 'Content-Disposition': ['attachment; filename="x.pdf"'] });
  // Headers already rewritten by the engine (e.g. $csp) are the ones extended.
  const engine = { responseHeaders: { 'Content-Type': 'application/pdf', 'Content-Security-Policy': ['script-src none'] } };
  assert.deepEqual(pdfAsDownload(pdf, engine).responseHeaders, { 'Content-Type': 'application/pdf', 'Content-Security-Policy': ['script-src none'], 'Content-Disposition': ['attachment'] });
  for (const unchanged of [
    { ...pdf, resourceType: 'subFrame' }, { ...pdf, statusCode: 404 }, { ...pdf, statusCode: 302 },
    { ...pdf, url: 'horizon-viewer://document/x' }, { ...pdf, responseHeaders: { 'Content-Type': ['text/html'] } },
    { ...pdf, responseHeaders: { 'Content-Type': ['application/pdf'], 'Content-Disposition': ['Attachment; filename=a.pdf'] } },
  ]) assert.deepEqual(pdfAsDownload(unchanged, {}), {}, JSON.stringify(unchanged));
  assert.deepEqual(pdfAsDownload(pdf, { cancel: true }), { cancel: true });
});

test('copyDownload copies without moving, renaming collisions and never overwriting without consent', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-viewer-copy-'));
  try {
    const cache = path.join(root, 'cache'); const out = path.join(root, 'out');
    fs.mkdirSync(cache); fs.mkdirSync(out);
    const source = path.join(cache, 'token.csv');
    fs.writeFileSync(source, 'a,b\n1,2\n');
    fs.writeFileSync(path.join(out, 'report.csv'), 'owner file');
    const first = copyDownload(source, out, 'report.csv', false);
    assert.equal(path.basename(first.path), 'report (1).csv');
    assert.equal(fs.readFileSync(first.path, 'utf8'), 'a,b\n1,2\n');
    assert.equal(fs.readFileSync(path.join(out, 'report.csv'), 'utf8'), 'owner file');
    assert.equal(fs.existsSync(source), true, 'the cached copy stays for viewing');
    const replaced = copyDownload(source, out, 'report.csv', true);
    assert.equal(replaced.replaced, true);
    assert.equal(fs.readFileSync(path.join(out, 'report.csv'), 'utf8'), 'a,b\n1,2\n');
    // Consent never follows a sanitized name.
    fs.writeFileSync(path.join(out, 'CON_.csv'), 'keep');
    const sanitized = copyDownload(source, out, 'CON:.csv', true);
    assert.notEqual(path.basename(sanitized.path), 'CON_.csv');
    assert.equal(fs.readFileSync(path.join(out, 'CON_.csv'), 'utf8'), 'keep');
    fs.mkdirSync(path.join(out, 'folder.csv'));
    assert.throws(() => copyDownload(source, out, 'folder.csv', true), /no longer a regular file/);
    assert.equal(fs.existsSync(source), true);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
