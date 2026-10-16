/** PDF popup/render/control regressions. Fresh TEMP profiles and loopback only.
 * Print controls are intercepted inside the real component; no printer job is sent.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents, type WebFrameMain } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { clearViewerCache, viewerToken } from '../../src/main/document-viewer';
import { applyAppHardening } from '../../src/main/hardening';
import { isPdfViewerDocument } from '../../src/main/navigation-policy';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { listenLoopback } from '../fixtures/loopback';
import { minimalPdf } from '../fixtures/pdf';
import { FixtureServer } from '../fixtures/server';
import { disableNativeOcclusionForTests, emulateFocusedPageForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-pdf-popups-'));
app.setPath('userData', path.join(temporary, 'profile'));
app.setPath('downloads', temporary);
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
let stage = 'startup';
const results: string[] = [];
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 15000;
  while (Date.now() < end) { if (await check()) return; await delay(50); }
  throw new Error(`PDF popup timeout: ${stage}`);
}
const js = async <T>(contents: WebContents | WebFrameMain, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
const pass = (name: string): void => { results.push(name); console.log(`PASS [pdf-popups] ${name}`); };
const pdf = minimalPdf('VOID POPUP PDF');

async function readyPdf(tab: Tab): Promise<WebFrameMain> {
  let frame: WebFrameMain | undefined;
  await wait(async () => {
    frame = tab.contents.mainFrame.framesInSubtree.find((candidate) => !candidate.detached && isPdfViewerDocument(candidate.url));
    return !!frame && await js<number>(frame, "document.querySelector('pdf-viewer')?.loadProgress_ ?? 0") === 100;
  });
  return frame!;
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const counts = new Map<string, number>();
  const count = (name: string): number => counts.get(name) ?? 0;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url!, 'http://site.localhost');
    counts.set(url.pathname, count(url.pathname) + 1);
    if (url.pathname === '/oversized.pdf') {
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename=oversized.pdf' });
      res.write(pdf);
      const chunk = Buffer.alloc(1024 * 1024, 32); let sent = 0;
      const write = (): void => {
        while (!res.destroyed && sent < 101) { sent++; if (!res.write(chunk)) { res.once('drain', write); return; } }
        if (!res.destroyed) res.end();
      };
      write(); return;
    }
    if (url.pathname.endsWith('.pdf')) {
      if (count(url.pathname) > 1) { res.writeHead(410); res.end('one-time document expired'); return; }
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' }); res.end(pdf); return;
    }
    if (url.pathname === '/fixture') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(`<!doctype html><title>PDF popup fixture</title>
<button id="open" style="position:fixed;left:0;top:0;width:300px;height:80px">Open statement</button>
<script>
const mode = new URL(location.href).searchParams.get('mode');
const immediateBlob = mode === 'blob-open' ? fetch('/blob-open.pdf').then(r => r.blob()).then(b => URL.createObjectURL(b)) : null;
document.getElementById('open').onclick = async () => {
  if (immediateBlob) { window.open(await immediateBlob); return; }
  const popup = window.open('about:blank');
  popup.document.write('<title>Loading statement</title><p>Loading. Please wait.</p>');
  popup.document.close();
  if (mode === 'http') { setTimeout(() => popup.location = '/popup-http.pdf', 100); return; }
  const response = await fetch('/' + mode + '.pdf', {method: 'POST'});
  const source = URL.createObjectURL(await response.blob());
  if (mode === 'blob-frame') {
    const frame = popup.document.createElement('iframe'); frame.src = source;
    frame.style = 'position:fixed;inset:0;width:100%;height:100%;border:0'; popup.document.body.append(frame);
  } else popup.location = source;
};
</script>`); return;
    }
    if (url.pathname === '/embedded') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<!doctype html><title>embedded PDF</title><iframe src="/embedded.pdf" width="700" height="500"></iframe>'); return;
    }
    res.writeHead(404); res.end();
  });
  const port = await listenLoopback(server);
  const origin = `http://site.localhost:${port}`;
  const shield = HorizonShield.fromLists([{ name: 'PDF fixtures', text: '||ads.localhost^' }]);
  const status = { state: 'active' as const, lists: [{ title: 'PDF fixtures', version: 'test' }], detail: '' };
  const profile = createNormalProfile(shield, 'persist:pdf-popup-fixture');
  const browser = new BrowserShell(ROOT, profile, status);
  const command = (value: BrowserCommand): Promise<BrowserState> => js(browser.ui.webContents, `window.horizon.command(${JSON.stringify(value)})`);
  const mediaServer = new FixtureServer(); await mediaServer.start();
  try {
    stage = 'audio';
    await browser.open(`${mediaServer.origin('site')}/media.html?t=pdf-popups`);
    const media = browser.tabs.active!;
    await wait(() => !media.contents.isLoading());
    await media.contents.executeJavaScript("window.__updates = 0; const a = document.querySelector('audio'); a.addEventListener('timeupdate', () => window.__updates++); a.play()", true);
    await wait(() => media.contents.isCurrentlyAudible());

    for (const mode of ['http', 'blob-top', 'blob-frame', 'blob-open']) {
      stage = mode;
      await command({ action: 'new-tab' });
      await command({ action: 'navigate', input: `${origin}/fixture?mode=${mode}` });
      const parent = browser.tabs.active!;
      await wait(async () => parent.contents.getURL() === `${origin}/fixture?mode=${mode}`
        && !parent.contents.isLoading() && await js<boolean>(parent.contents, "typeof document.getElementById('open')?.onclick === 'function'"));
      await emulateFocusedPageForTests(parent.contents);
      browser.window.focus(); parent.contents.focus();
      parent.contents.sendInputEvent({ type: 'mouseDown', x: 30, y: 30, button: 'left', clickCount: 1 });
      parent.contents.sendInputEvent({ type: 'mouseUp', x: 30, y: 30, button: 'left', clickCount: 1 });
      await wait(() => browser.tabs.all.some((tab) => tab.openerId === parent.id));
      const popup = browser.tabs.all.find((tab) => tab.openerId === parent.id)!;
      const component = await readyPdf(popup);
      assert.equal(parent.contents.getURL(), `${origin}/fixture?mode=${mode}`);
      assert.equal(count(mode === 'http' ? '/popup-http.pdf' : `/${mode}.pdf`), 1);
      assert.equal(browser.state().tabs.find((tab) => tab.id === popup.id)?.hasPdf, true);
      assert.equal(await js(popup.contents, 'typeof require + typeof process + typeof window.horizon'), 'undefinedundefinedundefined');
      if (mode === 'http') assert.equal(browser.state().tabs.find((tab) => tab.id === popup.id)?.viewer?.format, 'PDF');
      else assert.equal(browser.state().tabs.find((tab) => tab.id === popup.id)?.viewer, null);
      await command({ action: 'activate', id: popup.id });
      await wait(async () => js<boolean>(browser.ui.webContents, "!document.getElementById('viewer-tools').hidden"));
      assert.equal(await js(browser.ui.webContents, "document.getElementById('viewer-source').hidden"), true);
      assert.equal(await js(browser.ui.webContents, "document.getElementById('viewer-images').hidden"), true);
      pass(`${mode}: the delayed popup reaches PDFium 100% from one response, parent stays open, remote isolation intact`);

      console.log('PDF control state', await component.executeJavaScript(`(() => {
        const viewer = document.querySelector('pdf-viewer');
        const toolbar = viewer?.shadowRoot?.querySelector('viewer-toolbar');
        const print = toolbar?.shadowRoot?.querySelector('#print');
        return { print: !!print, disabled: print?.disabled, hidden: print?.hidden, printingEnabled: viewer?.printingEnabled_, load: viewer?.loadProgress_ };
      })()`));
      await component.executeJavaScript(`(() => {
        window.__prints = 0;
        const viewer = document.querySelector('pdf-viewer');
        if (typeof viewer.currentController?.print !== 'function') throw new Error('PDF controller has no print action');
        viewer.currentController.print = () => window.__prints++;
      })()`);
      await command({ action: 'viewer-print', id: popup.id });
      assert.equal(await js(component, 'window.__prints'), 1);
      browser.ui.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'P', modifiers: ['control'] });
      browser.ui.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'P', modifiers: ['control'] });
      await wait(async () => await js<number>(component, 'window.__prints') === 2);
      pass(`${mode}: Print and Ctrl+P route to the loaded PDF controller (printer action stubbed)`);

      const beforeIds = new Set(profile.downloads.list(browser.window.id).map((row) => row.id));
      popup.lastUserActivation = Date.now(); // Recent PDF interaction must not turn an explicit save into another view.
      await command({ action: 'viewer-download', id: popup.id });
      if (mode === 'http') {
        const saved = path.join(temporary, 'VOID HORIZON', 'popup-http.pdf');
        await wait(() => fs.existsSync(saved)); assert.deepEqual(fs.readFileSync(saved), pdf);
      } else {
        await wait(() => profile.downloads.list(browser.window.id).some((row) => !beforeIds.has(row.id) && row.status === 'completed'));
        const saved = profile.downloads.list(browser.window.id).find((row) => !beforeIds.has(row.id) && row.status === 'completed')!;
        assert.deepEqual(fs.readFileSync(saved.path), pdf);
      }
      assert.equal(count(mode === 'http' ? '/popup-http.pdf' : `/${mode}.pdf`), 1);
      pass(`${mode}: Download saves the original PDF bytes without another server response`);
      if (mode === 'blob-frame') {
        await captureArtifact(popup.contents, path.join(ROOT, 'test-results/pdf-popup-document.png'));
        await captureArtifact(browser.ui.webContents, path.join(ROOT, 'test-results/pdf-popup-toolbar.png'));
      }
    }

    stage = 'embedded HTTP';
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/embedded` });
    const embedded = browser.tabs.active!;
    await readyPdf(embedded);
    assert.equal(count('/embedded.pdf'), 1);
    pass('an HTTP PDF frame reaches PDFium 100%; the parent keeps its URL');

    stage = 'unknown-length preview cap';
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/oversized.pdf` });
    await wait(() => browser.state().tabs.some((tab) => tab.viewer?.status === 'failed'));
    const failedTab = browser.tabs.active!;
    await wait(() => !failedTab.contents.isLoading());
    const failed = profile.viewer.find(viewerToken(failedTab.contents.getURL()));
    assert.ok(failed); await failed.settled;
    assert.equal(failed.status, 'failed'); assert.equal(failed.item, undefined);
    assert.equal(fs.existsSync(failed.file), false);
    assert.match(await js<string>(failedTab.contents, 'document.body.textContent'), /100 MiB preview limit/);
    assert.equal(count('/oversized.pdf'), 1);
    pass('BUG-077: a real chunked preview over 100 MiB fails visibly, removes partial bytes and never refetches');

    stage = 'private generated document';
    const privateProfile = createPrivateProfile(shield);
    const privateBrowser = new BrowserShell(ROOT, privateProfile, status);
    await privateBrowser.open(`${origin}/embedded`);
    // Use a distinct URL because the normal fixture link expires after one response.
    await privateBrowser.tabs.active!.contents.executeJavaScript("document.querySelector('iframe').src = '/private.pdf'");
    await readyPdf(privateBrowser.tabs.active!);
    assert.equal(count('/private.pdf'), 1);
    privateBrowser.window.destroy();
    await wait(() => !privateBrowser.tabs.all.length);
    await disposePrivateProfile(privateProfile);
    pass('private PDF rendering stays in the disposable private session and disposes with it');

    const previous = await js<number>(media.contents, 'window.__updates');
    await delay(500);
    assert.ok(await js<number>(media.contents, 'window.__updates') > previous);
    assert.equal(await js(media.contents, "document.querySelector('audio').paused"), false);
    assert.equal(media.contents.isCurrentlyAudible(), true);
    pass('background audio remains audible/unpaused with fresh timeupdate events');
  } finally {
    const contents = browser.tabs.all.map((tab) => tab.contents);
    browser.window.destroy(); await wait(() => contents.every((item) => item.isDestroyed()));
    clearViewerCache(); server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve()));
    await mediaServer.stop();
  }
}

const timeout = setTimeout(() => { console.error(`PDF popup suite timed out: ${stage}`); app.exit(1); }, 120000);
void run().then(() => {
  clearTimeout(timeout);
  fs.writeFileSync(path.join(ROOT, 'test-results/pdf-popup-results.json'), JSON.stringify({ passed: results.length, results, runtime: process.versions }, null, 2));
  console.log(`PDF popup summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(error); app.exit(1); });
