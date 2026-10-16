import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import type { WebContents } from 'electron';
import { isPdfStreamNavigation, isPdfViewerDocument, isSameOriginBlob, PDF_VIEWER_HOST } from '../../src/main/navigation-policy';
import { pdfAction, pdfActionSource, pdfFrame, pdfOriginalUrl } from '../../src/main/pdf-controls';
import { parseCommand } from '../../src/shared/browser';

const viewer = `chrome-extension://${PDF_VIEWER_HOST}/index.html`;
const stream = `chrome-extension://${PDF_VIEWER_HOST}/12345678-abcd-1234-abcd-123456789abc`;

test('BUG-073: page-created blobs require the actual same web origin, including port and scheme', () => {
  assert.equal(isSameOriginBlob('blob:https://billing.example/1234', 'https://billing.example'), true);
  assert.equal(isSameOriginBlob('blob:http://site.localhost:8123/id', 'http://site.localhost:8123'), true);
  for (const [url, origin] of [
    ['blob:https://billing.example/id', 'https://billing.example.attacker.test'],
    ['blob:https://billing.example/id', 'http://billing.example'],
    ['blob:http://site.localhost:8123/id', 'http://site.localhost:8124'],
    ['blob:https://billing.example/id', undefined], ['blob:null/id', 'null'],
    ['blob:file:///C:/x', 'file:///C:/'], ['blob:https://site.onion/id', 'https://site.onion'],
    ['data:application/pdf;base64,JVBERg==', 'https://billing.example'],
    ['file:///C:/x.pdf', 'https://billing.example'], ['not a URL', 'https://billing.example'],
  ]) assert.equal(isSameOriginBlob(url!, origin), false, String(url));
});

test('BUG-074: only a PDF stream UUID beneath the built-in viewer document is admitted', () => {
  assert.equal(isPdfViewerDocument(viewer), true);
  assert.equal(isPdfViewerDocument(`${viewer}?x=1`), true);
  assert.equal(isPdfViewerDocument(stream), false);
  assert.equal(isPdfViewerDocument(viewer.replace('://', '://user:password@')), false);
  assert.equal(isPdfStreamNavigation(stream, viewer), true);
  for (const parent of [undefined, 'about:blank', 'https://billing.example/', stream,
    'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/index.html', `${viewer}/evil`])
    assert.equal(isPdfStreamNavigation(stream, parent), false, String(parent));
  for (const url of [viewer, `${stream}?x=1`, `${stream}#x`, stream.replace(PDF_VIEWER_HOST, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'),
    stream.replace('12345678-abcd-1234-abcd-123456789abc', 'page.html')])
    assert.equal(isPdfStreamNavigation(url, viewer), false, url);
});

test('BUG-074/075: PDF commands click only the component save/print control, refuse absent or disabled buttons', () => {
  let downloaded = 0, printed = 0;
  const download = { click: () => { downloaded++; }, disabled: false, hidden: false };
  const print = { click: () => { printed++; }, disabled: false, hidden: false };
  const controls = { shadowRoot: { querySelector: (selector: string) => selector === '#save' ? download : undefined } };
  const toolbar = { shadowRoot: { querySelector: (selector: string) => selector === '#print' ? print : selector === 'viewer-download-controls' ? controls : undefined } };
  const pdf = { loadProgress_: 100, currentController: { print: () => { printed++; } },
    shadowRoot: { querySelector: (selector: string) => selector === 'viewer-toolbar' ? toolbar : undefined } };
  const document = { querySelector: (selector: string) => selector === 'pdf-viewer' ? pdf : undefined };
  assert.equal(vm.runInNewContext(pdfActionSource('download'), { document, window: {} }), true);
  assert.equal(vm.runInNewContext(pdfActionSource('print'), { document }), true);
  assert.deepEqual([downloaded, printed], [1, 1]);
  pdf.loadProgress_ = 99;
  assert.equal(vm.runInNewContext(pdfActionSource('print'), { document }), false);
  assert.equal(vm.runInNewContext(pdfActionSource('print'), { document: { querySelector: () => undefined } }), false);
  assert.equal(printed, 1);
});

test('PDF controls require a live browser component child; page DOM and other extensions are never evaluated', async () => {
  const calls: string[] = [];
  const frame = { url: viewer, detached: false, executeJavaScript: (code: string) => { calls.push(code); return Promise.resolve(true); } };
  const main = { url: 'https://billing.example/', detached: false, framesInSubtree: [frame] };
  const contents = { isDestroyed: () => false, mainFrame: main } as unknown as WebContents;
  assert.equal(pdfFrame(contents), frame);
  await pdfAction(contents, 'print');
  assert.deepEqual(calls, [pdfActionSource('print')]);
  frame.url = 'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/index.html';
  await assert.rejects(pdfAction(contents, 'download'), /not ready/);
  frame.url = viewer; frame.detached = true;
  await assert.rejects(pdfAction(contents, 'print'), /not ready/);
  assert.equal(calls.length, 1);
});

test('native PDF save source is read only from the component and refuses local files, arbitrary schemes and oversized strings', async () => {
  let source: unknown = 'blob:https://billing.example/id';
  const frame = { url: viewer, detached: false, executeJavaScript: () => Promise.resolve(source) };
  const contents = { isDestroyed: () => false, mainFrame: { framesInSubtree: [frame] } } as unknown as WebContents;
  assert.equal(await pdfOriginalUrl(contents), source);
  source = 'https://billing.example/statement.pdf';
  assert.equal(await pdfOriginalUrl(contents), source);
  for (source of ['file:///C:/private.pdf', 'horizon-viewer://document/x', 'javascript:alert(1)', 'x'.repeat(8193), undefined])
    await assert.rejects(pdfOriginalUrl(contents), /source is not available/);
});

test('a page cannot impersonate the component from a PDF-looking main-frame URL', () => {
  const main = { url: viewer, detached: false, framesInSubtree: [] as unknown[] };
  main.framesInSubtree = [main];
  const contents = { isDestroyed: () => false, mainFrame: main } as unknown as WebContents;
  assert.equal(pdfFrame(contents), undefined);
  assert.equal(pdfFrame({ isDestroyed: () => true } as unknown as WebContents), undefined);
});

test('BUG-075: page-print accepts only a bounded owner-resolved tab ID, with no print settings or URL payload', () => {
  assert.deepEqual(parseCommand({ action: 'page-print', id: 12 }), { action: 'page-print', id: 12 });
  for (const value of [{ action: 'page-print', id: 0 }, { action: 'page-print', id: -1 }, { action: 'page-print' },
    { action: 'page-print', id: 1, silent: true }, { action: 'page-print', id: 1, url: 'file:///C:/' }])
    assert.throws(() => parseCommand(value));
});
