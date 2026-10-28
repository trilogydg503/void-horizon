/**
 * Document viewer slice 1 (docs/PLAN-DOCUMENT-VIEWER.md): real Chromium transfers into the
 * viewer cache, server-observed fetch-once, inert rendering, trusted toolbar actions, the
 * normal download path for everything else, cache deletion and uninterrupted playback.
 * Disposable TEMP profile/download folders and loopback servers only; no system clipboard,
 * printer or Windows app is used (print/openPath/save dialog are stubbed).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { app, dialog, shell as electronShell, type WebContents } from 'electron';
import { listenLoopback } from '../fixtures/loopback';
import { BrowserShell } from '../../src/main/browser-shell';
import { BookmarkStore } from '../../src/main/bookmarks';
import { HistoryStore } from '../../src/main/history';
import { applyAppHardening } from '../../src/main/hardening';
import { disableNativeOcclusionForTests } from '../harness';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { clearViewerCache, viewerCacheRoot } from '../../src/main/document-viewer';
import { FixtureServer } from '../fixtures/server';
import { captureArtifact } from '../capture';
import { minimalPdf } from '../fixtures/pdf';
import { minimalDocx, zip } from '../fixtures/zip';
import { disposeSanitizer, SANITIZE_MAX_CHARS, sanitizeHtml } from '../../src/main/document-sanitizer';
import type { BrowserCommand, BrowserState, ShieldStatus, TabState } from '../../src/shared/browser';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-viewer-'));
app.setPath('userData', path.join(temporary, 'profile'));
fs.mkdirSync(path.join(temporary, 'files')); fs.mkdirSync(path.join(temporary, 'chosen'));
app.setPath('downloads', path.join(temporary, 'files'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
let uncaught = false;
process.on('uncaughtException', (error) => { uncaught = true; console.error('UNCAUGHT:', error); app.exit(1); });
const results: string[] = [];
let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, ms = 10000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Viewer condition timed out during ${stage}`);
}
const evaluate = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
const pass = (label: string): void => { results.push(label); console.log(`PASS [viewer] ${label}`); };
const zoneOf = (file: string): string => { try { return fs.readFileSync(`${file}:Zone.Identifier`, 'utf8'); } catch { return 'ABSENT'; } };

const CSV = 'name,amount\nalpha,1\nbeta,2\n';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const README = (origin: string): string => ['# Fixture readme', '<script>window.__ran = 1</script>',
  '[relative](docs/other) [script](javascript:window.__ran=2)',
  `![badge](/badge.png) ![ad](${origin.replace('site.localhost', 'ads.localhost')}/ad.png)`].join('\n\n');
const HOSTILE = '<script>window.__ran = 1</script><img src="/beacon?t=markup"><meta http-equiv="refresh" content="0;url=/beacon?t=refresh">\n<a href="javascript:alert(1)">x</a>';

async function run(): Promise<void> {
  await app.whenReady();
  installCosmeticIpc(isWebsiteTab);
  const mediaFixture = new FixtureServer(); await mediaFixture.start();
  const counts = new Map<string, number>();
  const count = (route: string): number => counts.get(route) ?? 0;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url!, 'http://site.localhost');
    const route = `${req.method} ${url.pathname}`; counts.set(route, count(route) + 1);
    const attachment = (name: string, type: string, body: string | Buffer, status = 200): void => {
      res.writeHead(status, { 'content-type': type, 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' }); res.end(body);
    };
    if (url.pathname === '/page') {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(`<!doctype html><title>viewer fixture</title><style>a,button{position:fixed;left:0;width:300px;height:60px;display:block}</style>
<script src="http://ads.localhost:${(server.address() as AddressInfo).port}/ad.js"></script>
<a id="csv" style="top:0" href="/once.csv">csv</a><a id="xlsx" style="top:80px" href="/sheet.xlsx">xlsx</a><a id="pdf" style="top:240px" href="/doc.pdf">pdf</a>
<form method="post" action="/export"><input type="hidden" name="q" value="1"><button style="top:160px">export</button></form>`);
      return;
    }
    if (url.pathname === '/doc.pdf' || url.pathname === '/framed.pdf') { res.writeHead(200, { 'content-type': 'application/pdf', 'cache-control': 'no-store' }); res.end(minimalPdf('VOID PDF FIXTURE')); return; }
    if (url.pathname === '/framed') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>framed</title><iframe src="/framed.pdf" width="400" height="300"></iframe>'); return; }
    if (url.pathname === '/readme.md') { attachment('readme.md', 'text/markdown', README(origin)); return; }
    if (url.pathname === '/report.docx') { attachment('report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', minimalDocx(['<b>not markup</b> & quarterly text', { text: 'Web link', link: `${origin}/docs/other` }, { text: 'Script link', link: 'javascript:window.__ran=3' }])); return; }
    if (url.pathname === '/bomb.docx') { attachment('bomb.docx', 'application/octet-stream', zip([{ name: 'word/document.xml', data: 'x'.repeat(4096), declaredSize: 100 * 1024 * 1024 }])); return; }
    if (url.pathname === '/docs/other') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>other</title><p>other page</p>'); return; }
    if (url.pathname === '/badge.png' || url.pathname === '/ad.png') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(Buffer.from(PNG, 'base64')); return; }
    if (url.pathname === '/slow-page') { setTimeout(() => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>slow</title>'); }, 1500); return; }
    if (url.pathname === '/auto') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>auto</title><script>location.href = "/auto.txt";</script>'); return; }
    // One-time link: a second request would fail visibly.
    if (url.pathname === '/once.csv' || url.pathname === '/private.csv') { if (count(route) > 1) { res.writeHead(410); res.end('gone'); return; } attachment(url.pathname.slice(1), 'text/csv', CSV); return; }
    if (url.pathname === '/export' && req.method === 'POST') { attachment('report.json', 'application/json', '{"rows":[{"a":1}],"ok":true}'); return; }
    if (url.pathname === '/hostile.txt') { attachment('hostile.txt', 'text/plain', HOSTILE); return; }
    if (url.pathname === '/sheet.xlsx') { attachment('sheet.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', Buffer.from('PK\u0003\u0004 not a real workbook')); return; }
    if (url.pathname === '/setup.exe') { attachment('setup.exe', 'application/octet-stream', 'MZ fixture, never executed'); return; }
    if (url.pathname === '/auto.txt') { attachment('auto.txt', 'text/plain', 'auto'); return; }
    res.writeHead(404); res.end();
  });
  await listenLoopback(server);
  const origin = `http://site.localhost:${(server.address() as AddressInfo).port}`;
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'EasyList', version: 'test' }, { title: 'EasyPrivacy', version: 'test' }], detail: '' };
  const shield = HorizonShield.fromLists([{ name: 'Viewer fixtures', text: '||ads.localhost^' }]);
  const profile = createNormalProfile(shield, 'persist:viewer-fixture');
  fs.mkdirSync(path.join(temporary, 'library'));
  const library = { bookmarks: BookmarkStore.open(path.join(temporary, 'library')), history: HistoryStore.open(path.join(temporary, 'library')) };
  const browser = new BrowserShell(ROOT, profile, status, undefined, undefined, library);
  const ui = browser.ui.webContents;
  const command = (value: BrowserCommand): Promise<BrowserState> => evaluate(ui, `window.horizon.command(${JSON.stringify(value)})`);
  const viewerTab = (name: string): { tab: Tab; state: TabState } | undefined => {
    const state = browser.state().tabs.find((item) => item.viewer?.name === name);
    const tab = state ? browser.tabs.all.find((item) => item.id === state.id) : undefined;
    return tab && state ? { tab, state } : undefined;
  };
  const rendered = async (name: string): Promise<Tab> => {
    await wait(() => viewerTab(name)?.state.viewer?.status === 'ready');
    const { tab } = viewerTab(name)!;
    await wait(() => !tab.contents.isLoading() && tab.contents.getURL().startsWith('horizon-viewer://document/'));
    return tab;
  };
  /**
   * BUG-081: status-row buttons once wrapped under the page view. Every visible button must lie in
   * the row; buttons outside the document group lie in the window; the group lies in the window and
   * shows Print unscrolled; any group button can be scrolled into the group's box; at `fitsFrom`
   * and wider nothing needs scrolling, and narrower the mouse wheel scrolls the group.
   */
  const toolbarFits = async (label: string, widths: number[], fitsFrom: number): Promise<void> => {
    for (const width of widths) {
      browser.window.setContentSize(width, width === 640 ? 400 : 800);
      await delay(250);
      const layout = await evaluate<{ problems: string[]; scrolls: boolean; box: { x: number; y: number } }>(ui, `(() => {
        const row = document.querySelector('.status').getBoundingClientRect();
        const tools = document.getElementById('viewer-tools'); const box = tools.getBoundingClientRect();
        const inside = (r, left, right) => r.top >= row.top - 0.5 && r.bottom <= row.bottom + 0.5 && r.left >= left - 0.5 && r.right <= right + 0.5;
        const problems = [];
        if (!inside(box, 0, innerWidth)) problems.push('viewer-tools ' + JSON.stringify(box));
        tools.scrollLeft = 0;
        if (!inside(document.getElementById('viewer-print').getBoundingClientRect(), box.left, box.right)) problems.push('Print needs scrolling');
        for (const button of document.querySelectorAll('.status button')) {
          if (!button.getClientRects().length) continue;
          if (tools.contains(button)) button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const r = button.getBoundingClientRect();
          if (!(tools.contains(button) ? inside(r, box.left, box.right) : inside(r, 0, innerWidth))) problems.push(button.id + ' ' + JSON.stringify(r));
        }
        tools.scrollLeft = 0;
        return { problems, scrolls: tools.scrollWidth > tools.clientWidth + 1, box: { x: Math.round(box.left + box.width / 2), y: Math.round(box.top + box.height / 2) } };
      })()`);
      assert.deepEqual(layout.problems, [], `${label} toolbar at ${width}px`);
      if (width >= fitsFrom) assert.equal(layout.scrolls, false, `${label} toolbar fits unscrolled at ${width}px`);
      else {
        assert.equal(layout.scrolls, true, `${label} toolbar scrolls at ${width}px`);
        ui.sendInputEvent({ type: 'mouseWheel', x: layout.box.x, y: layout.box.y, deltaX: 0, deltaY: -120, canScroll: true });
        await wait(async () => await evaluate<number>(ui, "document.getElementById('viewer-tools').scrollLeft") > 0);
        await evaluate(ui, "document.getElementById('viewer-tools').scrollLeft = 0");
      }
    }
    browser.window.setContentSize(1280, 800);
    await delay(250);
  };
  const click = (contents: WebContents, y: number): void => {
    contents.sendInputEvent({ type: 'mouseDown', x: 30, y, button: 'left', clickCount: 1 });
    contents.sendInputEvent({ type: 'mouseUp', x: 30, y, button: 'left', clickCount: 1 });
  };
  const originalOpen = electronShell.openPath.bind(electronShell);
  const originalSave = dialog.showSaveDialog.bind(dialog);
  const opened: string[] = [];
  electronShell.openPath = (file: string) => { opened.push(file); return Promise.resolve(''); };
  try {
    stage = 'audio';
    await browser.open(`${mediaFixture.origin('site')}/media.html?t=viewer`);
    const media = browser.tabs.active!;
    await wait(() => !media.contents.isLoading());
    await media.contents.executeJavaScript("window.__updates = 0; const a = document.querySelector('audio'); a.addEventListener('timeupdate', () => window.__updates++); a.play()", true);
    await wait(() => media.contents.isCurrentlyAudible());
    const updatesAt = async (): Promise<number> => evaluate<number>(media.contents, 'window.__updates');
    const playing = async (label: string): Promise<void> => {
      const before = await updatesAt(); await delay(400);
      assert.ok(await updatesAt() > before, `${label}: fresh timeupdate events`);
      assert.equal(await evaluate(media.contents, "document.querySelector('audio').paused"), false, label);
      assert.equal(media.contents.isCurrentlyAudible(), true, label);
    };

    stage = 'page link opens a viewer tab';
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/page` });
    const page = browser.tabs.active!;
    await wait(() => !page.contents.isLoading() && page.contents.getURL().endsWith('/page'));
    await delay(300);
    assert.equal(count('GET /ad.js'), 0);
    click(page.contents, 30);
    const csv = await rendered('once.csv');
    assert.notEqual(csv, page);
    assert.equal(browser.tabs.active, csv);
    assert.equal(page.contents.getURL(), `${origin}/page`);
    assert.match(csv.contents.getURL(), /^horizon-viewer:\/\/document\/[a-f0-9]{48}$/);
    assert.equal(await evaluate(csv.contents, "document.querySelector('pre').textContent"), CSV);
    assert.equal(count('GET /once.csv'), 1);
    assert.equal(fs.readdirSync(path.join(temporary, 'files')).length, 0, 'nothing lands in the download folder');
    assert.equal(profile.session.listenerCount('will-download'), 1);
    pass('a clicked CSV link opens in a new viewer tab from one request; nothing is saved to Downloads');

    await wait(async () => evaluate<boolean>(ui, "!document.getElementById('viewer-tools').hidden"));
    const shown = await evaluate<{ address: string; security: string; real: string; disabled: boolean }>(ui,
      "({address: document.getElementById('address').value, security: document.getElementById('security').textContent, real: document.getElementById('real-url').textContent, disabled: document.getElementById('viewer-download').disabled})");
    assert.deepEqual(shown, { address: `${origin}/once.csv`, security: 'Document viewer · CSV · local copy', real: `Local copy of ${origin}/once.csv`, disabled: false });
    assert.equal(await evaluate(csv.contents, 'typeof window.horizon + typeof require + typeof process'), 'undefinedundefinedundefined');
    pass('trusted toolbar shows the source, a local-copy label and document actions; the page has no bridge or Node');
    if (await captureArtifact(csv.contents, path.join(ROOT, 'test-results/viewer-document.png'))
      && await captureArtifact(ui, path.join(ROOT, 'test-results/viewer-toolbar.png'))) console.log('viewer screenshots captured for visual inspection');

    stage = 'reload, zoom and find stay local';
    await command({ action: 'reload' });
    await wait(() => !csv.contents.isLoading());
    assert.equal(await evaluate(csv.contents, "document.querySelector('pre').textContent"), CSV);
    await command({ action: 'page-zoom', id: csv.id, direction: 'in' });
    assert.ok(csv.contents.getZoomFactor() > 1);
    assert.equal(count('GET /once.csv'), 1);
    pass('reload and zoom render from the cached file without another request');

    stage = 'download copies the cache';
    await command({ action: 'viewer-download', id: csv.id });
    const saved = path.join(temporary, 'files', 'VOID HORIZON', 'once.csv');
    assert.equal(fs.readFileSync(saved, 'utf8'), CSV);
    assert.match(zoneOf(saved), /ZoneId=3/);
    assert.match(browser.state().message, /^Saved a copy to .*once\.csv\.$/);
    await command({ action: 'viewer-open', id: csv.id });
    assert.deepEqual(opened, [path.join(temporary, 'files', 'VOID HORIZON', 'once (1).csv')]);
    assert.match(zoneOf(opened[0]!), /ZoneId=3/);
    assert.match(browser.state().message, /asked Windows to open it\.$/);
    assert.equal(count('GET /once.csv'), 1);
    pass('Download and Open in app copy the cached bytes with ZoneId=3; one-time link requested once');

    stage = 'ask where to save';
    await command({ action: 'download-ask', enabled: true });
    const chosen = path.join(temporary, 'chosen', 'picked.csv');
    let dialogs = 0;
    dialog.showSaveDialog = () => { dialogs++; return Promise.resolve({ canceled: false, filePath: chosen }); };
    await command({ action: 'viewer-download', id: csv.id });
    assert.equal(dialogs, 1);
    assert.equal(fs.readFileSync(chosen, 'utf8'), CSV);
    assert.match(zoneOf(chosen), /ZoneId=3/);
    dialog.showSaveDialog = () => { dialogs++; return Promise.resolve({ canceled: true, filePath: '' }); };
    await command({ action: 'viewer-download', id: csv.id });
    assert.equal(browser.state().message, 'Save cancelled. Nothing was saved.');
    dialog.showSaveDialog = originalSave;
    await command({ action: 'download-ask', enabled: false });
    let printed = 0;
    csv.contents.print = () => { printed++; };
    await command({ action: 'viewer-print', id: csv.id });
    assert.equal(printed, 1);
    assert.equal(count('GET /once.csv'), 1);
    pass('Ask mode uses the owner-bound Save As answer; cancel saves nothing; Print acts on the document');

    stage = 'commands are owner-bound';
    for (const action of ['viewer-download', 'viewer-open', 'viewer-print'] as const) {
      assert.equal(await evaluate(ui, `window.horizon.command(${JSON.stringify({ action, id: page.id })}).then(() => false, () => true)`), true);
      assert.equal(await evaluate(ui, `window.horizon.command(${JSON.stringify({ action, id: 999999 })}).then(() => false, () => true)`), true);
    }
    assert.equal(await evaluate(page.contents, "typeof window.horizon"), 'undefined');
    pass('viewer commands refuse non-document and foreign tabs');

    stage = 'typed hostile text';
    await command({ action: 'new-tab' });
    const typed = browser.tabs.active;
    await command({ action: 'navigate', input: `${origin}/hostile.txt` });
    const hostile = await rendered('hostile.txt');
    assert.equal(hostile, typed, 'a typed address that became a download reuses its blank tab');
    assert.equal(await evaluate(hostile.contents, "document.querySelector('pre').textContent"), HOSTILE);
    assert.equal(await evaluate(hostile.contents, "document.querySelectorAll('pre script, pre img, pre a, pre meta').length + (window.__ran ?? 0)"), 0);
    await evaluate(hostile.contents, `(() => { const s = document.createElement('script'); s.textContent = 'window.__ran = 2'; document.body.append(s);
      const i = document.createElement('img'); i.src = ${JSON.stringify(`${origin}/beacon?t=injected`)}; document.body.append(i); })()`);
    await delay(500);
    assert.equal(await evaluate(hostile.contents, 'window.__ran ?? 0'), 0, 'CSP refuses inline script');
    assert.equal(count('GET /beacon'), 0, 'CSP refuses every remote load');
    assert.equal(hostile.contents.getURL().startsWith('horizon-viewer://'), true);
    pass('hostile text is inert: escaped markup, CSP blocks injected script and images, no refresh or beacon');

    stage = 'unsupported format';
    await command({ action: 'activate', id: page.id });
    click(page.contents, 110);
    const sheet = await rendered('sheet.xlsx');
    assert.match(await evaluate<string>(sheet.contents, 'document.body.innerText'), /Can't preview this file[\s\S]*sheet\.xlsx · Excel workbook/);
    assert.equal(browser.state().tabs.find((item) => item.id === sheet.id)?.viewer?.unsupported, true);
    await command({ action: 'viewer-download', id: sheet.id });
    assert.equal(fs.readFileSync(path.join(temporary, 'files', 'VOID HORIZON', 'sheet.xlsx')).subarray(0, 2).toString(), 'PK');
    assert.equal(count('GET /sheet.xlsx'), 1);
    pass("XLSX shows Can't preview this file; Download saves the received bytes without another request");

    stage = 'POST export';
    await command({ action: 'activate', id: page.id });
    click(page.contents, 190);
    const report = await rendered('report.json');
    assert.match(await evaluate<string>(report.contents, "document.querySelector('pre').textContent"), /^\{\n {2}"rows": \[/);
    assert.equal(count('POST /export'), 1);
    await command({ action: 'reload' });
    await wait(() => !report.contents.isLoading());
    assert.equal(count('POST /export'), 1);
    pass('a POST result opens pretty-printed JSON and is never resubmitted by reload');

    stage = 'normal download path';
    const before = browser.state().tabs.length;
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/setup.exe` });
    await wait(() => browser.state().downloads.some((item) => item.name === 'setup.exe' && item.status === 'completed'));
    assert.equal(browser.state().tabs.filter((item) => item.viewer).length, 4);
    await command({ action: 'navigate', input: `${origin}/auto` });
    await wait(() => browser.state().downloads.some((item) => item.name === 'auto.txt' && item.status === 'completed'));
    assert.equal(browser.state().tabs.length, before + 1);
    assert.equal(browser.state().tabs.filter((item) => item.viewer).length, 4);
    pass('non-document types and page-started downloads without a gesture keep the normal download path');

    stage = 'startup about:blank grants nothing';
    // A window's first tab loads about:blank through the address path; that is no download intent.
    const plain = new BrowserShell(ROOT, profile, status);
    try {
      await plain.open();
      const blank = plain.tabs.active!;
      await wait(() => !blank.contents.isLoading());
      blank.contents.downloadURL(`${origin}/auto.txt?t=startup`);
      await wait(() => plain.state().downloads.some((item) => item.name.startsWith('auto') && item.status === 'completed'));
      assert.equal(plain.state().tabs.some((item) => item.viewer), false);
      // A typed navigation's grant covers only a download starting at that address.
      await plain.command({ action: 'navigate', input: `${origin}/slow-page` });
      await wait(() => count('GET /slow-page') === 1);
      blank.contents.downloadURL(`${origin}/auto.txt?t=pending`);
      await wait(() => plain.state().downloads.filter((item) => item.name.startsWith('auto') && item.status === 'completed').length === 2);
      assert.equal(plain.state().tabs.some((item) => item.viewer), false);
    } finally { plain.window.destroy(); }
    pass('startup about:blank and a pending typed navigation grant no view to a different download');

    stage = 'tab close deletes cache';
    const cache = path.join(viewerCacheRoot(), 'persist-viewer-fixture');
    assert.equal(fs.readdirSync(cache).length, 4);
    await command({ action: 'close', id: report.id });
    await wait(() => fs.readdirSync(cache).length === 3);
    pass('closing a document tab deletes its cached file');

    stage = 'PDF in the built-in viewer';
    await command({ action: 'activate', id: page.id });
    click(page.contents, 270);
    const pdf = await rendered('doc.pdf');
    assert.equal(count('GET /doc.pdf'), 1);
    assert.equal(page.contents.getURL(), `${origin}/page`, 'the page that linked the PDF stays open');
    const documentUrl = pdf.contents.getURL();
    // Built-in viewer: extension frame plus the stream frame that renders our cached document.
    await wait(() => pdf.contents.mainFrame.framesInSubtree.some((frame) => frame !== pdf.contents.mainFrame && frame.url === documentUrl));
    const extension = pdf.contents.mainFrame.framesInSubtree.find((frame) => frame.url.startsWith('chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html'));
    assert.ok(extension, 'Chromium PDF viewer frame');
    assert.equal(browser.state().tabs.find((item) => item.id === pdf.id)?.viewer?.format, 'PDF');
    assert.equal(await evaluate(pdf.contents, 'typeof window.horizon + typeof require'), 'undefinedundefined');
    pass('a clicked inline PDF opens from one request in the built-in viewer inside a document tab (BUG-072)');
    await delay(500);
    if (await captureArtifact(pdf.contents, path.join(ROOT, 'test-results/viewer-pdf.png'))) console.log('PDF viewer screenshot captured for visual inspection');

    const rows = browser.state().downloads.length;
    const viewerSave: unknown = await extension.executeJavaScript(`(() => {
      const viewer = document.querySelector('pdf-viewer');
      const toolbar = viewer?.shadowRoot?.querySelector('viewer-toolbar');
      const controls = toolbar?.shadowRoot?.querySelector('viewer-download-controls');
      const button = controls?.shadowRoot?.querySelector('#save');
      if (!button) return false;
      button.click(); return true;
    })()`);
    assert.equal(viewerSave, true, 'built-in viewer Save button');
    const savedPdf = path.join(temporary, 'files', 'VOID HORIZON', 'doc.pdf');
    await wait(() => fs.existsSync(savedPdf) && fs.statSync(savedPdf).size > 0);
    assert.equal(fs.readFileSync(savedPdf).subarray(0, 5).toString(), '%PDF-');
    assert.match(zoneOf(savedPdf), /ZoneId=3/);
    assert.equal(browser.state().downloads.length, rows + 1);
    assert.equal(browser.state().downloads.at(-1)!.path, savedPdf);
    assert.equal(browser.state().downloads.at(-1)!.status, 'completed');
    assert.equal(count('GET /doc.pdf'), 1);
    pass("the PDF viewer's own Save keeps cached bytes/ZoneId=3, adds one Completed download row and makes no new request");

    stage = 'document toolbar geometry';
    await wait(async () => await evaluate<string>(ui, `document.querySelector('.tab[data-id="${pdf.id}"] button').textContent`) === 'doc.pdf');
    assert.equal(browser.state().tabs.find((item) => item.id === pdf.id)?.title, 'doc.pdf');
    await command({ action: 'viewer-download', id: pdf.id });
    assert.match(browser.state().message, /^Saved a copy to .*doc \(1\)\.pdf\.$/);
    await toolbarFits('PDF', [1280, 1100, 1000, 900, 801, 800, 700, 640], 640);
    if (await captureArtifact(ui, path.join(ROOT, 'test-results/viewer-pdf-toolbar.png'))) console.log('PDF document toolbar captured for visual inspection');
    pass('BUG-081/082: PDF tab shows its file name; Download, Open in app and Print stay on the status row at every width');

    const viewers = browser.state().tabs.filter((item) => item.viewer).length;
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/framed` });
    const framed = browser.tabs.active;
    assert.ok(framed);
    await wait(() => !framed.contents.isLoading() && framed.contents.getURL().endsWith('/framed'));
    await delay(1200);
    assert.equal(count('GET /framed.pdf'), 1);
    assert.equal(browser.state().tabs.filter((item) => item.viewer).length, viewers);
    assert.equal(browser.state().downloads.some((item) => item.name.includes('framed')), false);
    pass('an embedded PDF frame is neither downloaded nor turned into a document tab');

    stage = 'sanitizer';
    const cleaned = await sanitizeHtml([
      '<p onclick="x()">text</p><img src=x onerror="window.__ran=4"><img src="https://example.com/a.png"><img src="data:image/png;base64,AAAA">',
      '<a href="javascript:alert(1)">j</a><a href=" JaVaScRiPt:alert(1)">k</a><a href="https://example.com/" target="_blank">ok</a>',
      '<svg><script>alert(1)</script></svg><math><mi xlink:href="javascript:alert(1)">m</mi></math><iframe src="https://example.com"></iframe>',
      '<form action="https://example.com"><input name="q"></form><style>*{}</style><p style="color:red" id="clobber" name="x">s</p>',
      '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></p></noscript>',
    ].join(''));
    assert.doesNotMatch(cleaned.html, /onclick|onerror|javascript:|<svg|<math|<iframe|<form|<input|<style|style=|id=|name=|target=|<script/i);
    assert.match(cleaned.html, /<img src="https:\/\/example.com\/a.png">/);
    assert.match(cleaned.html, /<img src="data:image\/png;base64,AAAA">/);
    assert.match(cleaned.html, /<a href="https:\/\/example.com\/">ok<\/a>/);
    assert.equal(cleaned.remoteImages, 1);
    await assert.rejects(sanitizeHtml('x'.repeat(SANITIZE_MAX_CHARS + 1)), /too large/);
    pass('the isolated DOMPurify renderer removes script, handlers, javascript: URLs, SVG/MathML, frames, forms, styles and mXSS payloads');

    stage = 'Markdown';
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/readme.md` });
    const readme = await rendered('readme.md');
    assert.equal(await evaluate(readme.contents, "document.querySelector('article h1').textContent"), 'Fixture readme');
    assert.equal(await evaluate(readme.contents, "document.querySelectorAll('article script, article iframe').length + (window.__ran ?? 0)"), 0);
    assert.match(await evaluate<string>(readme.contents, "document.querySelector('article').textContent"), /<script>window.__ran = 1<\/script>/);
    assert.deepEqual(await evaluate(readme.contents, "[...document.querySelectorAll('article a')].map((a) => a.getAttribute('href'))"), [`${origin}/docs/other`]);
    assert.equal(count('GET /badge.png') + count('GET /ad.png'), 0);
    await wait(async () => evaluate<boolean>(ui, "!document.getElementById('viewer-images').hidden"));
    assert.equal(await evaluate(ui, "document.getElementById('viewer-images').textContent"), 'Load images (2)');
    assert.equal(await evaluate(ui, "document.getElementById('viewer-source').hidden"), false);
    await toolbarFits('Markdown', [1280, 1100, 1000, 900, 801, 800, 700, 640], 800);
    pass('Markdown renders raw HTML as text, keeps only web links (resolved to the source) and holds images back');

    await command({ action: 'viewer-images', id: readme.id });
    await wait(() => count('GET /badge.png') === 1);
    await delay(400);
    assert.equal(count('GET /ad.png'), 0, 'Shield still blocks a document image on a blocked host');
    assert.equal(count('GET /readme.md'), 1);
    await wait(async () => evaluate<boolean>(ui, "document.getElementById('viewer-images').hidden"));
    pass('Load images fetches document images once through Shield; the ad-host image stays blocked');

    await command({ action: 'viewer-source', id: readme.id });
    await wait(async () => (await evaluate<string>(readme.contents, "document.querySelector('pre')?.textContent ?? ''")).startsWith('# Fixture readme'));
    assert.equal(await evaluate(ui, "document.getElementById('viewer-source').textContent"), 'View rendered');
    await command({ action: 'viewer-source', id: readme.id });
    await wait(async () => evaluate<boolean>(readme.contents, "document.querySelector('article h1') !== null"));
    assert.equal(count('GET /readme.md'), 1);
    pass('View source and View rendered switch locally without another request');

    await evaluate(readme.contents, "document.querySelector('article a').click()");
    await wait(() => readme.contents.getURL() === `${origin}/docs/other` && !readme.contents.isLoading());
    await wait(() => browser.state().tabs.find((item) => item.id === readme.id)?.viewer === null);
    pass('a rendered web link navigates the tab normally and leaves the document view');

    stage = 'DOCX';
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/report.docx` });
    const word = await rendered('report.docx');
    assert.match(await evaluate<string>(word.contents, "document.querySelector('article').textContent"), /<b>not markup<\/b> & quarterly text/);
    assert.equal(await evaluate(word.contents, "document.querySelectorAll('article b, article script').length + (window.__ran ?? 0)"), 0);
    assert.deepEqual(await evaluate(word.contents, "[...document.querySelectorAll('article a')].map((a) => a.getAttribute('href'))"), [`${origin}/docs/other`, null]);
    await command({ action: 'viewer-download', id: word.id });
    const savedDocx = path.join(temporary, 'files', 'VOID HORIZON', 'report.docx');
    assert.equal(fs.readFileSync(savedDocx).subarray(0, 2).toString(), 'PK');
    assert.match(zoneOf(savedDocx), /ZoneId=3/);
    assert.equal(count('GET /report.docx'), 1);
    pass('DOCX renders read-only; DOMPurify keeps the web link and drops javascript:; Download saves the original');

    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/bomb.docx` });
    const bomb = await rendered('bomb.docx');
    const refusal = await evaluate<string>(bomb.contents, 'document.body.innerText');
    assert.match(refusal, /Can't preview this document[\s\S]*expands too much/);
    assert.equal((await command({ action: 'state' })).activeId, bomb.id, 'the trusted UI stays responsive');
    pass("a zip-bomb DOCX is refused before decompression with Can't preview; Download remains available");

    stage = 'private window';
    const privateProfile = createPrivateProfile(shield);
    const privateBrowser = new BrowserShell(ROOT, privateProfile, status);
    await privateBrowser.open(`${origin}/private.csv`);
    await wait(() => privateBrowser.state().tabs.some((item) => item.viewer?.status === 'ready'));
    const privateCache = path.join(viewerCacheRoot(), privateProfile.partition);
    assert.equal(fs.readdirSync(privateCache).length, 1);
    assert.equal(browser.state().tabs.some((item) => item.viewer?.name === 'private.csv'), false);
    const privateContents = privateBrowser.tabs.all.map((tab) => tab.contents);
    privateBrowser.window.destroy();
    await wait(() => privateContents.every((contents) => contents.isDestroyed()));
    await disposePrivateProfile(privateProfile);
    assert.equal(fs.existsSync(privateCache), false);
    assert.equal(count('GET /private.csv'), 1);
    pass('private documents stay in their window and their cache folder is deleted on disposal');

    await playing('after every document action');
    pass('started audio in another tab keeps playing through opening, saving, closing and private disposal');

    stage = 'exit cleanup';
    const contents = browser.tabs.all.map((tab) => tab.contents);
    browser.window.destroy();
    await wait(() => contents.every((item) => item.isDestroyed()));
    await wait(() => !fs.existsSync(cache) || fs.readdirSync(cache).length === 0);
    clearViewerCache();
    assert.equal(fs.existsSync(viewerCacheRoot()), false);
    pass('window destruction and exit cleanup leave no viewer cache');
  } catch (error: unknown) { console.error(`Failure during ${stage}:`, error); throw error; } finally {
    electronShell.openPath = originalOpen; dialog.showSaveDialog = originalSave;
    disposeSanitizer();
    if (!browser.window.isDestroyed()) browser.window.destroy();
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve()));
    await mediaFixture.stop();
  }
}

const timeout = setTimeout(() => { console.error(`Viewer suite timed out during: ${stage}`); app.exit(1); }, 90000);
void run().then(() => {
  if (uncaught) { app.exit(1); return; }
  clearTimeout(timeout); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/viewer-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Viewer summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(error); app.exit(1); });
