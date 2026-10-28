/** Real cached saves; shared by source and ASAR. Native dialogs/apps/Explorer are stubbed. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { dialog, shell as electronShell, type SaveDialogReturnValue, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { DownloadHistoryStore, DOWNLOAD_HISTORY_FILE } from '../../src/main/download-history';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import type { BrowserCommand, BrowserState } from '../../src/shared/browser';
import { FixtureServer } from '../fixtures/server';
import { minimalPdf } from '../fixtures/pdf';
import { minimalDocx } from '../fixtures/zip';
import { listenLoopback } from '../fixtures/loopback';
import { emulateFocusedPageForTests } from '../harness';

const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 15000;
  while (Date.now() < end) { if (await check()) return; await delay(30); }
  throw new Error('Viewer save history condition timed out');
}
const js = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
async function close(browser: BrowserShell): Promise<void> {
  if (browser.window.isDestroyed()) return;
  const contents = [browser.ui.webContents, ...browser.tabs.all.map(tab => tab.contents)];
  browser.window.destroy(); await wait(() => contents.every(contents => contents.isDestroyed()));
}

export async function viewerSaveHistoryChecks(root: string, data: string, pass: (label: string) => void): Promise<void> {
  fs.mkdirSync(data, { recursive: true });
  const documents = new Map<string, { type: string; bytes: Buffer }>([
    ['report.pdf', { type: 'application/pdf', bytes: minimalPdf('SYNTHETIC HISTORY PDF') }],
    ['legacy.doc', { type: 'application/msword', bytes: Buffer.from('Synthetic legacy document fixture') }],
    ['report.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', bytes: minimalDocx(['Synthetic Word report']) }],
    ['readme.md', { type: 'text/markdown', bytes: Buffer.from('# Synthetic markdown') }],
    ['notes.txt', { type: 'text/plain', bytes: Buffer.from('Synthetic text') }],
    ['report.json', { type: 'application/json', bytes: Buffer.from('{"synthetic":true}') }],
  ]);
  const counts = new Map<string, number>();
  const server = http.createServer((request, response) => {
    const url = new URL(request.url!, 'http://site.localhost'); const key = `${request.method} ${url.pathname}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (url.pathname === '/form') { response.end('<!doctype html><form method="POST" action="/export"><button style="position:fixed;left:0;top:0;width:300px;height:60px">Export</button></form>'); return; }
    const name = url.pathname === '/export' ? 'report.json' : url.pathname.slice(1);
    const document = documents.get(name);
    if (!document) { response.writeHead(404); response.end(); return; }
    if ((counts.get(key) ?? 0) > 1 && url.pathname !== '/report.pdf') { response.writeHead(410); response.end('one-time URL'); return; }
    response.writeHead(200, { 'content-type': document.type, 'content-disposition': `attachment; filename="${url.pathname === '/export' ? 'post.json' : name}"`, 'cache-control': 'no-store' });
    response.end(document.bytes);
  });
  await listenLoopback(server); const origin = `http://site.localhost:${(server.address() as AddressInfo).port}`;
  const media = new FixtureServer(); await media.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: '||ads.localhost^' }]);
  const profile = createNormalProfile(shield, 'persist:viewer-save-history');
  const directory = path.join(data, 'history'); profile.downloads.setHistory(DownloadHistoryStore.open(directory));
  const status = { state: 'active' as const, lists: [], detail: '' };
  const browser = new BrowserShell(root, profile, status);
  const other = new BrowserShell(root, profile, status);
  const privateProfile = createPrivateProfile(shield); const privateBrowser = new BrowserShell(root, privateProfile, status);
  const originalSave = dialog.showSaveDialog.bind(dialog); const originalOpen = electronShell.openPath.bind(electronShell);
  const originalReveal = electronShell.showItemInFolder.bind(electronShell);
  let revealed = ''; electronShell.showItemInFolder = file => { revealed = file; };
  electronShell.openPath = () => Promise.resolve('Fixture open refusal');
  const command = (payload: BrowserCommand): Promise<BrowserState> => js(browser.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
  const rows = (): BrowserState['downloads'] => browser.state().downloads;
  const latest = (): BrowserState['downloads'][number] => rows().at(-1)!;
  try {
    await browser.open(`${media.origin('site')}/media.html?t=save-history`); await other.open();
    const music = browser.tabs.active!; await wait(() => !music.contents.isLoading());
    await music.contents.executeJavaScript("window.ticks=0;document.querySelector('audio').addEventListener('timeupdate',()=>window.ticks++);document.querySelector('audio').play()", true);
    await wait(() => music.contents.isCurrentlyAudible());
    const ticks = await js<number>(music.contents, 'window.ticks');
    let wordId = 0; let savedCount = 0;
    for (const [name, document] of documents) {
      await command({ action: 'new-tab' }); await command({ action: 'navigate', input: `${origin}/${name}?token=must-not-persist#private` });
      await wait(() => browser.state().tabs.some(tab => tab.viewer?.name === name && tab.viewer.status === 'ready'));
      const tab = browser.tabs.active!; if (name === 'report.docx') wordId = tab.id;
      const before = rows().length; assert.equal(before, savedCount, 'previewing alone is not a completed save');
      await command({ action: 'viewer-download', id: tab.id });
      assert.equal(rows().length, before + 1, `BUG-122: ${name} saved a copy but did not add exactly one download row`);
      const row = latest(); assert.equal(row.name, name); assert.equal(row.status, 'completed');
      assert.equal(row.received, document.bytes.length); assert.equal(row.total, document.bytes.length);
      assert.deepEqual(fs.readFileSync(row.path), document.bytes); assert.match(fs.readFileSync(row.path + ':Zone.Identifier', 'utf8'), /ZoneId=3/);
      assert.equal(row.retryable, false); assert.equal(row.active, false); assert.equal(row.source, origin + '/' + name);
      assert.equal(counts.get('GET /' + name), 1, 'saved cached bytes must not be fetched again');
      savedCount++;
    }
    pass('PDF, DOC, DOCX, Markdown, text and JSON saved copies each create one Completed row with actual bytes and Internet marking; source requested once');

    await command({ action: 'activate', id: wordId });
    const beforeAsk = rows().length; const chosen = path.join(data, 'chosen.docx'); fs.writeFileSync(chosen, 'Existing fixture');
    await command({ action: 'download-ask', enabled: true });
    dialog.showSaveDialog = owner => { assert.equal(owner, browser.window); return Promise.resolve({ canceled: false, filePath: chosen }); };
    await command({ action: 'viewer-download', id: wordId }); assert.equal(rows().length, beforeAsk + 1); assert.equal(latest().path, chosen);
    assert.deepEqual(fs.readFileSync(chosen), documents.get('report.docx')!.bytes);
    dialog.showSaveDialog = () => Promise.resolve({ canceled: true, filePath: '' });
    await command({ action: 'viewer-download', id: wordId }); assert.equal(rows().length, beforeAsk + 1);
    dialog.showSaveDialog = () => Promise.resolve({ canceled: false, filePath: path.join(data, 'missing', 'failed.docx') });
    await command({ action: 'viewer-download', id: wordId }); assert.equal(rows().length, beforeAsk + 1);
    await command({ action: 'download-reveal', id: latest().id }); assert.equal(revealed, chosen);
    await assert.rejects(other.command({ action: 'download-reveal', id: latest().id }));
    pass('Save As/confirmed replacement records the chosen path once; cancel and failure add no Completed row; Reveal is explicit and owner-bound');

    await command({ action: 'download-ask', enabled: false }); const beforeOpen = rows().length;
    await command({ action: 'viewer-open', id: wordId });
    assert.equal(rows().length, beforeOpen + 1); assert.equal(latest().status, 'completed');
    assert.ok(fs.existsSync(latest().path)); assert.match(browser.state().message, /could not open/);
    pass('Open in app records the saved file even when Windows refuses to launch its application');

    await command({ action: 'new-tab' }); await command({ action: 'navigate', input: origin + '/form' });
    const form = browser.tabs.active!; await wait(() => !form.contents.isLoading());
    await emulateFocusedPageForTests(form.contents); form.contents.focus();
    form.contents.sendInputEvent({ type: 'mouseDown', x: 30, y: 30, button: 'left', clickCount: 1 });
    form.contents.sendInputEvent({ type: 'mouseUp', x: 30, y: 30, button: 'left', clickCount: 1 });
    await wait(() => browser.state().tabs.some(tab => tab.viewer?.name === 'post.json' && tab.viewer.status === 'ready'));
    const beforePost = rows().length; await command({ action: 'viewer-download', id: browser.tabs.active!.id });
    assert.equal(rows().length, beforePost + 1); assert.equal(latest().initiator, origin + '/'); assert.equal(counts.get('POST /export'), 1); assert.equal(counts.get('GET /export') ?? 0, 0);
    pass('saving a POST-generated document records the cached copy without repeating the POST or issuing a GET');

    profile.downloads.flushHistory();
    assert.equal(DownloadHistoryStore.open(directory).list().length, rows().length);
    const disk = fs.readFileSync(path.join(directory, DOWNLOAD_HISTORY_FILE)); assert.doesNotMatch(disk.toString('utf8'), /must-not-persist|token=|horizon-viewer:/);
    const savedFiles = rows().map(row => row.path); await command({ action: 'downloads-panel', open: true });
    await wait(() => js<boolean>(browser.ui.webContents, `document.querySelectorAll('#download-list article').length === ${rows().length}`));
    await command({ action: 'download-clear-finished' }); assert.equal(rows().length, 0); assert.deepEqual(DownloadHistoryStore.open(directory).list(), []);
    assert.ok(savedFiles.every(file => fs.existsSync(file)));
    pass('document rows render in Downloads, reopen from bounded redacted history, and Clear removes metadata while keeping files');

    const normalBytes = fs.readFileSync(path.join(directory, DOWNLOAD_HISTORY_FILE));
    await privateBrowser.open(origin + '/report.pdf?private=fixture');
    await wait(() => privateBrowser.state().tabs.some(tab => tab.viewer?.status === 'ready'));
    await privateBrowser.command({ action: 'viewer-download', id: privateBrowser.tabs.active!.id });
    const privateRow = privateBrowser.state().downloads.at(-1)!; assert.equal(privateRow.status, 'completed');
    assert.equal(privateBrowser.state().downloadHistory.saved, false); assert.deepEqual(fs.readFileSync(path.join(directory, DOWNLOAD_HISTORY_FILE)), normalBytes);
    const privateOwner = privateBrowser.window.id;
    await close(privateBrowser); await disposePrivateProfile(privateProfile);
    assert.deepEqual(fs.readFileSync(privateRow.path), documents.get('report.pdf')!.bytes); assert.equal(privateProfile.downloads.list(privateOwner).length, 0);
    assert.equal(music.contents.isCurrentlyAudible(), true); assert.ok(await js<number>(music.contents, 'window.ticks') > ticks);
    pass('private document copies get window-only rows and keep saved files after disposal; normal history and started audio stay intact');

    await command({ action: 'download-ask', enabled: true });
    let resolveSave: ((result: SaveDialogReturnValue) => void) | undefined;
    dialog.showSaveDialog = () => new Promise(resolve => { resolveSave = resolve; });
    const pendingSave = browser.command({ action: 'viewer-download', id: wordId }); await wait(() => resolveSave !== undefined);
    await command({ action: 'close', id: wordId }); const late = path.join(data, 'late.docx');
    resolveSave!({ canceled: false, filePath: late }); await pendingSave;
    assert.equal(fs.existsSync(late), false); assert.equal(rows().length, 0);
    pass('a late Save As answer after closing the document neither copies bytes nor creates a history row');
  } finally {
    dialog.showSaveDialog = originalSave; electronShell.openPath = originalOpen; electronShell.showItemInFolder = originalReveal;
    await close(other); await close(browser);
    if (!privateBrowser.window.isDestroyed()) { await close(privateBrowser); await disposePrivateProfile(privateProfile); }
    await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }); await media.stop();
  }
}
