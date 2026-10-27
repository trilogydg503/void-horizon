/**
 * Page sharing (docs/PLAN-SITE-SHARING.md) in real Electron windows. The system clipboard and
 * Windows mail handler are NEVER used: both are replaced before any window exists and the
 * replacement is asserted. Disposable TEMP profile and loopback servers only.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { app, clipboard, shell as electronShell, type WebContents } from 'electron';

// Replace the clipboard and mail handler first; abort if that did not take effect.
const copied: string[] = [];
const mailed: string[] = [];
const clipboardStub = (text: string): Promise<void> => { copied.push(text); return Promise.resolve(); };
clipboard.writeText = clipboardStub;
electronShell.openExternal = (url: string) => { mailed.push(url); return Promise.resolve(); };
if (clipboard.writeText !== clipboardStub) throw new Error('Clipboard stub not installed; refusing to touch the system clipboard');

import { listenLoopback } from '../fixtures/loopback';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { disableNativeOcclusionForTests } from '../harness';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab } from '../../src/main/tabs';
import { FixtureServer } from '../fixtures/server';
import { captureArtifact } from '../capture';
import type { BrowserCommand, BrowserState, ShieldStatus } from '../../src/shared/browser';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-share-'));
app.setPath('userData', path.join(temporary, 'profile'));
fs.mkdirSync(path.join(temporary, 'files'));
app.setPath('downloads', path.join(temporary, 'files'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
let uncaught = false;
process.on('uncaughtException', (error) => { uncaught = true; console.error('UNCAUGHT:', error); app.exit(1); });
const results: string[] = [];
let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Share condition timed out during ${stage}`);
}
const evaluate = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
const pass = (label: string): void => { results.push(label); console.log(`PASS [share] ${label}`); };
const HOSTILE_TITLE = '<img src=x onerror=alert(1)> Product‮';

async function run(): Promise<void> {
  await app.whenReady();
  installCosmeticIpc(isWebsiteTab);
  const media = new FixtureServer(); await media.start();
  const server = http.createServer((req, res) => {
    const url = new URL(req.url!, 'http://site.localhost');
    if (url.pathname === '/item') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(`<!doctype html><meta charset="utf-8"><title>${HOSTILE_TITLE.replace(/</g, '&lt;')}</title><p>item</p>`); return; }
    if (url.pathname === '/data.csv') { res.writeHead(200, { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="data.csv"' }); res.end('a,b\n'); return; }
    res.writeHead(404); res.end();
  });
  await listenLoopback(server);
  const origin = `http://site.localhost:${(server.address() as AddressInfo).port}`;
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Share fixtures', version: 'test' }], detail: '' };
  const shield = HorizonShield.fromLists([{ name: 'Share fixtures', text: '||ads.localhost^' }]);
  const profile = createNormalProfile(shield, 'persist:share-fixture');
  const browser = new BrowserShell(ROOT, profile, status);
  const ui = browser.ui.webContents;
  const command = (value: unknown): Promise<BrowserState> => evaluate(ui, `window.horizon.command(${JSON.stringify(value)})`);
  const refused = (value: unknown): Promise<boolean> => evaluate(ui, `window.horizon.command(${JSON.stringify(value)}).then(() => false, () => true)`);
  try {
    stage = 'audio';
    await browser.open(`${media.origin('site')}/media.html?t=share`);
    const music = browser.tabs.active!;
    await wait(() => !music.contents.isLoading());
    await music.contents.executeJavaScript("window.__updates = 0; const a = document.querySelector('audio'); a.addEventListener('timeupdate', () => window.__updates++); a.play()", true);
    await wait(() => music.contents.isCurrentlyAudible());

    stage = 'panel';
    await command({ action: 'new-tab' } satisfies BrowserCommand);
    await command({ action: 'navigate', input: `${origin}/item?id=7&utm_source=mail&fbclid=abc` } satisfies BrowserCommand);
    const page = browser.tabs.active!;
    await wait(() => !page.contents.isLoading() && page.contents.getURL().includes('/item'));
    await evaluate(ui, "document.getElementById('share').click()");
    await wait(async () => evaluate<boolean>(ui, "!document.getElementById('share-panel').hidden"));
    await wait(async () => evaluate<boolean>(ui, "document.activeElement?.id === 'share-close'"));
    const state = browser.state().share;
    assert.equal(state.url, page.contents.getURL());
    assert.equal(state.cleanUrl, `${origin}/item?id=7`);
    assert.equal(state.title, '<img src=x onerror=alert(1)> Product');
    assert.ok(state.qr && state.qr.path.length > 0);
    assert.equal(await evaluate(ui, "document.querySelectorAll('#share-panel img').length"), 0);
    assert.equal(await evaluate(ui, "document.getElementById('share-page-title').textContent"), '<img src=x onerror=alert(1)> Product');
    assert.equal(await evaluate(ui, "document.querySelector('#share-qr path').getAttribute('d')"), state.qr.path);
    assert.equal(await evaluate(ui, "document.getElementById('share-clean').hidden"), false);
    pass('Share shows the real address, a clean variant, hostile titles as text and a local QR code; focus starts in the panel');

    stage = 'copy';
    await evaluate(ui, "document.getElementById('share-copy').click()");
    await wait(() => copied.length === 1);
    await evaluate(ui, "document.getElementById('share-clean').click()");
    await wait(() => copied.length === 2);
    await evaluate(ui, "document.getElementById('share-copy-title').click()");
    await wait(() => copied.length === 3);
    assert.deepEqual(copied, [page.contents.getURL(), `${origin}/item?id=7`, `<img src=x onerror=alert(1)> Product\n${page.contents.getURL()}`]);
    await wait(() => browser.state().share.notice === 'Title and link copied.');
    await evaluate(ui, "document.getElementById('share-email').click()");
    await wait(() => mailed.length === 1);
    assert.match(mailed[0]!, /^mailto:\?subject=[^&]+&body=http%3A%2F%2Fsite\.localhost/);
    pass('Copy link, Copy clean link, Copy title and link and Email use the main-process address (clipboard and mail stubbed)');

    stage = 'refusals';
    await page.contents.executeJavaScript("history.pushState({}, '', '/item?id=8'); document.title = 'Changed'");
    await wait(() => browser.state().share.url === `${origin}/item?id=8`);
    assert.equal(browser.state().share.title, 'Changed');
    assert.equal(await refused({ action: 'share-copy', id: page.id, variant: 'link', url: 'https://evil.example/' }), true, 'no UI-supplied address');
    assert.equal(await refused({ action: 'share-copy', id: music.id, variant: 'link' }), true, 'only the active tab');
    assert.equal(await refused({ action: 'share-copy', id: page.id, variant: 'raw' }), true);
    assert.equal(await refused({ action: 'share-copy', id: page.id, variant: 'clean' }), true, 'nothing to clean any more');
    assert.equal(await evaluate(page.contents, 'typeof window.horizon'), 'undefined');
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' }); ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await wait(async () => evaluate<boolean>(ui, "document.getElementById('share-panel').hidden"));
    assert.equal(await refused({ action: 'share-copy', id: page.id, variant: 'link' }), true, 'panel must be open');
    assert.equal(copied.length, 3);
    pass('the shared address follows the committed URL; foreign tabs, extra payloads and closed-panel commands are refused');

    stage = 'saved YouTube query semantics';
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

    stage = 'blank and document tabs';
    await command({ action: 'new-tab' });
    await command({ action: 'share-panel', open: true });
    assert.equal(browser.state().share.available, false);
    assert.equal(await evaluate(ui, "document.getElementById('share-copy').disabled"), true);
    assert.equal(await refused({ action: 'share-copy', id: browser.tabs.active!.id, variant: 'link' }), true);
    await command({ action: 'share-panel', open: false });
    await command({ action: 'navigate', input: `${origin}/data.csv` });
    await wait(() => browser.state().tabs.some((tab) => tab.viewer?.status === 'ready'));
    await command({ action: 'share-panel', open: true });
    assert.equal(browser.state().share.url, `${origin}/data.csv`);
    assert.equal(browser.state().share.title, 'data.csv');
    await command({ action: 'share-panel', open: false });
    pass('new tabs share nothing; a document tab shares its web source, never its local viewer address');

    stage = 'private';
    const privateProfile = createPrivateProfile(shield);
    const privateBrowser = new BrowserShell(ROOT, privateProfile, status);
    await privateBrowser.open(`${origin}/item?id=9`);
    await wait(() => !privateBrowser.tabs.active!.contents.isLoading());
    await privateBrowser.command({ action: 'share-panel', open: true });
    assert.equal(privateBrowser.state().share.privateWindow, true);
    // Direct main commands publish asynchronously; require the actual visible renderer state.
    await wait(() => evaluate<boolean>(privateBrowser.ui.webContents, "document.getElementById('share-private').hidden === false"));
    const privateContents = [privateBrowser.ui.webContents, ...privateBrowser.tabs.all.map((tab) => tab.contents)];
    privateBrowser.window.destroy();
    await wait(() => privateContents.every((contents) => contents.isDestroyed()));
    await disposePrivateProfile(privateProfile);
    pass('private windows say the link leaves the window');

    stage = 'audio check';
    const before = await evaluate<number>(music.contents, 'window.__updates');
    await delay(400);
    assert.ok(await evaluate<number>(music.contents, 'window.__updates') > before);
    assert.equal(await evaluate(music.contents, "document.querySelector('audio').paused"), false);
    assert.equal(music.contents.isCurrentlyAudible(), true);
    pass('started audio in another tab keeps playing through every share action');

    await command({ action: 'activate', id: page.id });
    await command({ action: 'share-panel', open: true });
    await delay(200);
    if (await captureArtifact(ui, path.join(ROOT, 'test-results/share-panel.png'))) console.log('share panel screenshot captured for visual inspection');
  } catch (error: unknown) { console.error(`Failure during ${stage}:`, error); throw error; } finally {
    if (!browser.window.isDestroyed()) browser.window.destroy();
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve()));
    await media.stop();
  }
}

const timeout = setTimeout(() => { console.error(`Share suite timed out during: ${stage}`); app.exit(1); }, 60000);
void run().then(() => {
  if (uncaught) { app.exit(1); return; }
  clearTimeout(timeout); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/share-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Share summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(error); app.exit(1); });
