/**
 * Phase 3d: "Ask where to save each file". Real windows, trusted UI, Chromium transfers from a
 * local server and actual NTFS files. Only the native Save As dialog is stubbed; its answers,
 * timing and owner window are recorded.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { listenLoopback } from '../fixtures/loopback';
import { app, dialog, type SaveDialogOptions, type SaveDialogReturnValue, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { PREFERENCES_FILE, PreferenceStore } from '../../src/main/preferences';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState, DownloadState, ShieldStatus } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FixtureServer } from '../fixtures/server';
import { holdFixtureFile } from '../fixtures/file-lock';
import { checkSaveQueue } from './queue';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-save-as-'));
app.setPath('userData', path.join(temporary, 'profile'));
fs.mkdirSync(path.join(temporary, 'files'));
app.setPath('downloads', path.join(temporary, 'files'));
const CHOSEN = path.join(temporary, 'chosen');
fs.mkdirSync(CHOSEN);
const STORE = path.join(temporary, 'app-data');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
let uncaught = false; let stage = 'startup';
process.on('uncaughtException', (error) => { uncaught = true; console.error(`UNCAUGHT during ${stage}:`, error); app.exit(1); });
const results: string[] = [];
const TEXT = 'VOID Save As fixture; never executable.';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 15000;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try { return await Promise.race([contents.executeJavaScript(code) as Promise<T>, new Promise<T>((_resolve, reject) => { timer = setTimeout(() => reject(new Error(`Renderer timeout: ${stage}`)), 8000); })]); }
  finally { clearTimeout(timer); }
}
const pass = (label: string): void => { results.push(label); console.log(`PASS [save-as] ${label}`); stage = `after ${label}`; };
const real = (file: string): string => fs.realpathSync(file);
const zoneOf = (file: string): string => { try { return fs.readFileSync(`${file}:Zone.Identifier`, 'utf8'); } catch { return 'ABSENT'; } };

type Answer = SaveDialogReturnValue | Error;
interface Deferred { promise: Promise<Answer>; release: (answer: Answer) => void }
function deferred(): Deferred {
  let release!: (answer: Answer) => void;
  return { promise: new Promise<Answer>((resolve) => { release = resolve; }), release };
}
const save = (file: string): Answer => ({ canceled: false, filePath: file });
const CANCEL: SaveDialogReturnValue = { canceled: true, filePath: '' };

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const media = new FixtureServer(); await media.start();
  const requests: string[] = []; let slowClosed = 0;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url!, 'http://site.localhost'); requests.push(`${url.pathname}${url.search}`);
    if (url.pathname === '/page') { res.end('<!doctype html><title>Save As fixture</title><p>Save As fixture</p>'); return; }
    const name = url.searchParams.get('name') ?? 'report.txt';
    const headers = { 'content-type': 'application/octet-stream', 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`, 'cache-control': 'no-store' };
    if (url.pathname === '/slow') {
      res.writeHead(200, { ...headers, 'content-length': 8 * 1024 * 1024 }); res.write(Buffer.alloc(65536, 65));
      const timer = setInterval(() => { if (!res.destroyed) res.write(Buffer.alloc(65536, 65)); }, 100);
      res.on('close', () => { clearInterval(timer); slowClosed++; }); return;
    }
    const size = Number(url.searchParams.get('size') ?? 0); const ms = Number(url.searchParams.get('ms') ?? 0);
    const payload = size > 0 ? Buffer.alloc(size, 86) : Buffer.from(TEXT);
    res.writeHead(200, { ...headers, 'content-length': payload.length });
    if (!ms) { res.end(payload); return; }
    let offset = 0;
    const timer = setInterval(() => {
      if (res.destroyed) { clearInterval(timer); return; }
      const chunk = payload.subarray(offset, offset + 65536); offset += chunk.length;
      if (offset >= payload.length) { clearInterval(timer); res.end(chunk); } else res.write(chunk);
    }, ms);
    res.on('close', () => clearInterval(timer));
  });
  await listenLoopback(server);
  const origin = `http://site.localhost:${(server.address() as AddressInfo).port}`;
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Save As fixtures', version: 'test' }], detail: '' };
  const shield = HorizonShield.fromLists([{ name: 'Save As fixtures', text: '||ads.localhost^' }]);
  const profile = createNormalProfile(shield, 'persist:save-as-fixture');
  const preferences = PreferenceStore.open(STORE);
  const browser = new BrowserShell(ROOT, profile, status, preferences); browser.window.hide();
  const other = new BrowserShell(ROOT, profile, status); other.window.hide();
  const ui = browser.ui.webContents;
  browser.window.on('close', () => { console.log(`FIXTURE WINDOW CLOSE during ${stage}`); });
  browser.window.on('closed', () => { console.log(`FIXTURE WINDOW CLOSED during ${stage}`); });
  const command = (shell: BrowserShell, value: BrowserCommand): Promise<BrowserState> => evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify(value)})`);
  const record = (shell: BrowserShell, id: number): DownloadState => shell.state().downloads.find((item) => item.id === id)!;
  const defaults = profile.downloads.folder;
  const staging = (): string[] => fs.existsSync(defaults) ? fs.readdirSync(defaults).filter((name) => name.startsWith('Unconfirmed')) : [];
  const savedPrefs = (): Record<string, unknown> => JSON.parse(fs.readFileSync(path.join(STORE, PREFERENCES_FILE), 'utf8')) as Record<string, unknown>;

  // Native dialog stub: records owner window and options; answers are queued per call.
  const calls: Array<{ window: unknown; options: SaveDialogOptions }> = [];
  const answers: Array<Answer | Deferred> = [];
  let open = 0; let maxOpen = 0; let unexpected = 0;
  const originalDialog = dialog.showSaveDialog.bind(dialog);
  dialog.showSaveDialog = async (...args: unknown[]): Promise<SaveDialogReturnValue> => {
    calls.push({ window: args.length > 1 ? args[0] : undefined, options: args.at(-1) as SaveDialogOptions });
    open++; maxOpen = Math.max(maxOpen, open);
    try {
      const next = answers.shift();
      if (next === undefined) { unexpected++; return CANCEL; }
      const answer = 'promise' in next ? await next.promise : next;
      if (answer instanceof Error) throw answer;
      return answer;
    } finally { open--; }
  };

  const start = async (shell: BrowserShell, url: string): Promise<DownloadState> => {
    const before = shell.state().downloads.length;
    shell.tabs.active!.contents.downloadURL(url);
    await wait(() => shell.state().downloads.length > before);
    return shell.state().downloads.at(-1)!;
  };
  const finished = async (shell: BrowserShell, id: number): Promise<DownloadState> => {
    await wait(() => { const item = record(shell, id); return item.status !== 'progressing' && !item.choosing && !item.active; });
    return record(shell, id);
  };

  try {
    await browser.open(`${origin}/page`); await other.open(`${origin}/page`);
    const tab = browser.tabs.active!;
    await wait(() => !tab.contents.isLoading() && !other.tabs.active!.contents.isLoading());

    stage = 'default mode';
    await command(browser, { action: 'downloads-panel', open: true });
    await wait(async () => evaluate(ui, "!document.getElementById('downloads-panel').hidden"));
    assert.equal(await evaluate(ui, "document.getElementById('download-ask').checked"), false);
    assert.match(await evaluate<string>(ui, "document.getElementById('download-ask-note').textContent"), /nothing is replaced/);
    const plain = await finished(browser, (await start(browser, `${origin}/file?name=report.txt&t=default`)).id);
    assert.equal(plain.status, 'completed'); assert.equal(real(path.dirname(plain.path)), real(defaults));
    assert.equal(calls.length, 0);
    pass('Ask is off by default: downloads save to the default folder with no dialog');

    stage = 'enable ask';
    await evaluate(ui, "document.getElementById('download-ask').click()");
    await wait(() => browser.state().downloadAsk);
    assert.equal(other.state().downloadAsk, true);
    assert.deepEqual(savedPrefs(), { schema: 8, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: true, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: true, theme: 'dark', forceDarkPages: false });
    await wait(async () => (await evaluate<string>(ui, "document.getElementById('download-ask-note').textContent")).includes('Saved for this profile.'));
    assert.equal(await evaluate(ui, "document.getElementById('download-ask').checked"), true);
    pass('the real checkbox enables Ask for the profile, saves the current schema and updates every window');

    stage = 'chosen folder';
    const hostile = '<img src=x onerror=alert(1)>.txt';
    answers.push(save(path.join(CHOSEN, 'Quarterly report.txt')));
    await tab.contents.executeJavaScript(`{ const link = document.createElement('a'); link.href = ${JSON.stringify(`${origin}/file?name=${encodeURIComponent(hostile)}&t=chosen`)}; document.body.append(link); link.click(); }`, true);
    await wait(() => calls.length === 1);
    const asked = calls[0]!;
    assert.equal(asked.window, browser.window);
    const suggested = path.basename(asked.options.defaultPath!);
    assert.equal(path.dirname(asked.options.defaultPath!), defaults);
    assert.doesNotMatch(suggested, /[<>:"/\\|?*]/); assert.ok(suggested.endsWith('.txt'));
    assert.deepEqual(asked.options.filters, [{ name: '.txt file', extensions: ['txt'] }, { name: 'All files', extensions: ['*'] }]);
    assert.deepEqual(asked.options.properties, ['showOverwriteConfirmation']);
    const chosen = await finished(browser, browser.state().downloads.at(-1)!.id);
    assert.equal(chosen.status, 'completed'); assert.equal(chosen.path, path.join(real(CHOSEN), 'Quarterly report.txt'));
    assert.equal(fs.readFileSync(chosen.path, 'utf8'), TEXT);
    assert.match(zoneOf(chosen.path), /ZoneId=3/);
    assert.deepEqual(staging(), []);
    assert.equal(requests.filter((request) => request.includes('t=chosen')).length, 1);
    await wait(async () => evaluate(ui, `document.querySelector('[data-id="${chosen.id}"] [data-action=download-reveal]')?.hidden === false`));
    assert.equal(await evaluate(ui, "document.querySelectorAll('#download-list img').length"), 0);
    pass('owner-bound Save As places one server transfer in the chosen folder with sanitized suggestion and Windows zone marking');

    stage = 'page-generated file in Ask mode';
    // BUG-046: the owner's setup (Ask on, claude.ai-style blob file) gets the same Save As flow.
    const callsBeforeBlob = calls.length;
    answers.push(save(path.join(CHOSEN, 'page made.py')));
    await tab.contents.executeJavaScript(`{ const url = URL.createObjectURL(new Blob(['print("VOID")'], { type: 'text/x-python' })); const link = document.createElement('a'); link.href = url; link.download = 'build_icon.py'; document.body.append(link); link.click(); }`, true);
    await wait(() => calls.length === callsBeforeBlob + 1);
    assert.equal(calls.at(-1)!.window, browser.window);
    assert.equal(path.basename(calls.at(-1)!.options.defaultPath!), 'build_icon.py');
    const pageMade = await finished(browser, browser.state().downloads.at(-1)!.id);
    assert.equal(pageMade.status, 'completed'); assert.equal(pageMade.path, path.join(real(CHOSEN), 'page made.py'));
    assert.equal(fs.readFileSync(pageMade.path, 'utf8'), 'print("VOID")');
    assert.equal(pageMade.source, `Generated by the page at ${origin}`); assert.equal(pageMade.retryable, false);
    assert.match(zoneOf(pageMade.path), /ZoneId=3/);
    assert.deepEqual(staging(), []);
    pass('BUG-046: a page-generated file in Ask mode uses the owner-bound Save As with its suggested name and zone marking');

    stage = 'refused before the transfer in Ask mode';
    // BUG-153: Shield refuses the request, so Chromium hands over a transfer that already failed: nothing to save.
    const callsBeforeRefused = calls.length;
    const refused = await finished(browser, (await start(browser, `${origin.replace('site.localhost', 'ads.localhost')}/file?name=refused.txt&t=refused`)).id);
    await delay(300);
    console.log('CHECK [refused in Ask mode]', refused.status, refused.detail, calls.length - callsBeforeRefused);
    assert.equal(calls.length, callsBeforeRefused, 'no Save As dialog for a refused request');
    assert.equal(refused.status, 'interrupted'); assert.equal(refused.retryable, true);
    assert.equal(requests.some((request) => request.includes('t=refused')), false);
    assert.deepEqual(staging(), []);
    pass('BUG-153: a download Shield refuses in Ask mode fails in the panel without a Save As dialog; nothing reaches the server and no staging file is left');

    stage = 'cancel during transfer';
    const slowGate = deferred(); answers.push(slowGate);
    const before = slowClosed;
    const slow = await start(browser, `${origin}/slow?name=big.bin&t=cancel`);
    assert.equal(path.dirname(calls.at(-1)!.options.defaultPath!), real(CHOSEN)); // last folder remembered this run
    await wait(() => record(browser, slow.id).received > 0 && open === 1);
    await wait(async () => (await evaluate<string>(ui, `document.querySelector('[data-id="${slow.id}"] [data-field=progress]')?.textContent ?? ''`)).includes('destination not chosen'));
    slowGate.release(CANCEL);
    await wait(() => record(browser, slow.id).status === 'cancelled' && slowClosed > before);
    assert.match(record(browser, slow.id).detail, /Save cancelled\. No file was kept\./);
    await wait(() => staging().length === 0);
    pass('cancelling Save As during a transfer stops the server transfer and keeps no file');

    stage = 'choice during transfer';
    answers.push(save(path.join(CHOSEN, 'medium.bin')));
    const medium = await start(browser, `${origin}/file?name=medium.bin&size=2097152&ms=40&t=medium`);
    await wait(() => { const item = record(browser, medium.id); return item.active === true && item.detail.startsWith('Will be saved in'); });
    const placed = await finished(browser, medium.id);
    assert.equal(placed.path, path.join(real(CHOSEN), 'medium.bin')); assert.equal(fs.statSync(placed.path).size, 2097152);
    assert.match(zoneOf(placed.path), /ZoneId=3/);
    pass('a destination chosen during the transfer is applied when it finishes');

    stage = 'answer after transfer';
    const lateGate = deferred(); answers.push(lateGate);
    const late = await start(browser, `${origin}/file?name=late.txt&t=late`);
    await wait(() => { const item = record(browser, late.id); return item.status === 'completed' && item.choosing && !item.active; });
    await wait(async () => (await evaluate<string>(ui, `document.querySelector('[data-id="${late.id}"] [data-field=progress]')?.textContent ?? ''`)).startsWith('transfer finished · destination not chosen'));
    assert.equal(await evaluate(ui, `document.querySelector('[data-id="${late.id}"] [data-action=download-reveal]')?.hidden`), true);
    await assert.rejects(browser.command({ action: 'download-reveal', id: late.id }), /no longer available/);
    await captureArtifact(ui, path.join(ROOT, 'test-results/save-as-panel.png'));
    lateGate.release(save(path.join(CHOSEN, 'late.txt')));
    const lateDone = await finished(browser, late.id);
    assert.equal(lateDone.path, path.join(real(CHOSEN), 'late.txt')); assert.equal(fs.readFileSync(lateDone.path, 'utf8'), TEXT);
    assert.deepEqual(staging(), []);
    pass('a finished transfer waits unrevealed for the answer, then moves to the chosen folder');

    stage = 'cancel after transfer';
    const doneGate = deferred(); answers.push(doneGate);
    const dropped = await start(browser, `${origin}/file?name=dropped.txt&t=dropped`);
    await wait(() => { const item = record(browser, dropped.id); return item.status === 'completed' && item.choosing; });
    assert.equal(staging().length, 1);
    doneGate.release(CANCEL);
    await wait(() => record(browser, dropped.id).status === 'cancelled');
    assert.deepEqual(staging(), []); assert.equal(fs.existsSync(path.join(defaults, 'dropped.txt')), false);
    pass('cancelling after the transfer finished removes the received data');

    stage = 'replace and appearing name';
    fs.writeFileSync(path.join(CHOSEN, 'existing.txt'), 'owner file');
    answers.push(save(path.join(CHOSEN, 'existing.txt')));
    const replaced = await finished(browser, (await start(browser, `${origin}/file?name=existing.txt&t=replace`)).id);
    assert.equal(replaced.path, path.join(real(CHOSEN), 'existing.txt')); assert.equal(fs.readFileSync(replaced.path, 'utf8'), TEXT);
    assert.match(replaced.detail, /replaced the existing file, as you confirmed/);
    answers.push(save(path.join(CHOSEN, 'appears.txt')));
    const appearing = await start(browser, `${origin}/file?name=appears.txt&size=2097152&ms=40&t=appears`);
    await wait(() => { const item = record(browser, appearing.id); return item.active === true && item.detail.startsWith('Will be saved in'); });
    fs.writeFileSync(path.join(CHOSEN, 'appears.txt'), 'owner file appeared later');
    const kept = await finished(browser, appearing.id);
    assert.equal(path.basename(kept.path), 'appears (1).txt'); assert.match(kept.detail, /already exists, so it was saved as appears \(1\)\.txt/);
    assert.equal(fs.readFileSync(path.join(CHOSEN, 'appears.txt'), 'utf8'), 'owner file appeared later');
    pass('only a file confirmed in the dialog is replaced; a name that appears later is kept and numbered');

    stage = 'BUG-064 locked replacement';
    const retryAudio = browser.tabs.createTab(profile, { activate: false });
    await browser.tabs.navigate(retryAudio, `${media.origin('site')}/media.html?t=retry-save-audio`);
    await retryAudio.contents.executeJavaScript("window.retryAudioTicks = 0; document.querySelector('audio').addEventListener('timeupdate', () => window.retryAudioTicks++); document.querySelector('audio').play()", true);
    await wait(() => retryAudio.contents.isCurrentlyAudible());
    await retryAudio.contents.executeJavaScript('window.__retrySaveMarker = 1');
    const retryMedia = await evaluate<{ marker: number; ticks: number }>(retryAudio.contents, "({marker: window.__retrySaveMarker, ticks: window.retryAudioTicks})");
    await command(browser, { action: 'downloads-panel', open: true });
    const lockedTarget = path.join(CHOSEN, 'locked.txt');
    fs.writeFileSync(lockedTarget, 'existing fixture must survive');
    let releaseLock = await holdFixtureFile(lockedTarget);
    try {
      answers.push(save(lockedTarget));
      const locked = await finished(browser, (await start(browser, `${origin}/file?name=locked.txt&t=locked`)).id);
      assert.equal(locked.status, 'save-failed', 'a failed selected destination must not report completed in Downloads');
      assert.equal(fs.readFileSync(lockedTarget, 'utf8'), 'existing fixture must survive');
      assert.equal(fs.readFileSync(locked.path, 'utf8'), TEXT);
      assert.match(zoneOf(locked.path), /ZoneId=3/);
      assert.match(locked.detail, /Save again/);
      await wait(async () => evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]')?.hidden === false`));
      await evaluate(ui, `document.querySelector('[data-id="${locked.id}"]').scrollIntoView({block:'nearest'})`);
      await captureArtifact(ui, path.join(ROOT, 'test-results/bug064-save-failed.png'));
      const requestCount = requests.length;
      await command(other, { action: 'downloads-panel', open: true });
      await assert.rejects(command(other, { action: 'download-save-again', id: locked.id }), /does not belong/);
      await command(other, { action: 'downloads-panel', open: false });
      await assert.rejects(command(browser, { action: 'download-retry', id: locked.id }), /Use Save again/);
      for (const retryAnswer of [save(lockedTarget), save('\\\\server\\share\\refused.txt')]) {
        answers.push(retryAnswer);
        await command(browser, { action: 'download-save-again', id: locked.id });
        await wait(() => !record(browser, locked.id).choosing && answers.length === 0);
        assert.equal(record(browser, locked.id).status, 'save-failed');
        assert.equal(record(browser, locked.id).path, locked.path);
        assert.equal(fs.readFileSync(lockedTarget, 'utf8'), 'existing fixture must survive');
        assert.equal(fs.readFileSync(locked.path, 'utf8'), TEXT);
      }
      await releaseLock(); releaseLock = () => Promise.resolve();
      answers.push(CANCEL);
      await wait(async () => evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]')?.disabled === false`));
      await evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]').click()`);
      await wait(() => calls.length > 0 && !record(browser, locked.id).choosing && answers.length === 0);
      assert.equal(record(browser, locked.id).status, 'save-failed'); assert.equal(fs.readFileSync(locked.path, 'utf8'), TEXT);
      answers.push(save(lockedTarget));
      await wait(async () => evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]')?.disabled === false`));
      await evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]').click()`);
      await wait(() => record(browser, locked.id).status === 'completed' && !record(browser, locked.id).choosing);
      assert.equal(record(browser, locked.id).path, lockedTarget);
      assert.equal(fs.readFileSync(lockedTarget, 'utf8'), TEXT); assert.match(zoneOf(lockedTarget), /ZoneId=3/);
      assert.equal(requests.length, requestCount, 'Save again must not request the download again');
      assert.equal(await evaluate(retryAudio.contents, 'window.__retrySaveMarker'), retryMedia.marker);
      assert.ok(await evaluate<number>(retryAudio.contents, 'window.retryAudioTicks') > retryMedia.ticks);
      assert.ok(retryAudio.contents.isCurrentlyAudible());
      pass('BUG-064: native locked replacement preserves both files, shows Save failed, and Save again replaces after unlock without another request');
    } finally { await releaseLock(); }

    stage = 'BUG-048 sanitized collision';
    const normalized = path.join(CHOSEN, 'normalized.txt');
    fs.writeFileSync(normalized, 'owner file must survive normalization');
    answers.push(save(path.join(CHOSEN, 'ｎｏｒｍａｌｉｚｅｄ.txt')));
    const safeCopy = await finished(browser, (await start(browser, `${origin}/file?name=normalized.txt&t=bug048`)).id);
    assert.equal(fs.readFileSync(normalized, 'utf8'), 'owner file must survive normalization');
    assert.equal(path.basename(safeCopy.path), 'normalized (1).txt');
    assert.equal(fs.readFileSync(safeCopy.path, 'utf8'), TEXT);
    assert.match(safeCopy.detail, /made safe for Windows/);
    assert.match(safeCopy.detail, /already exists/);
    assert.doesNotMatch(safeCopy.detail, /as you confirmed/);
    assert.match(zoneOf(safeCopy.path), /ZoneId=3/);
    pass('BUG-048: normalization cannot transfer replacement consent to a different file');

    stage = 'unusable answers';
    fs.mkdirSync(path.join(CHOSEN, 'folder.txt'));
    const unusable: Array<[Answer, RegExp, string]> = [
      [save('\\\\server\\share\\unc.txt'), /Network and device paths are not supported/, 'unc'],
      [save(path.join(CHOSEN, 'folder.txt')), /belongs to a folder, a link or another download/, 'folder'],
      [save(path.join(CHOSEN, 'missing', 'missing.txt')), /The chosen folder is not available/, 'missing'],
      [save(path.join(CHOSEN, 'stream.txt:Zone.Identifier')), /made safe for Windows: stream\.txt_Zone\.Identifier/, 'stream'],
      [new Error('dialog failed'), /The save dialog could not open/, 'error'],
    ];
    for (const [answer, reason, label] of unusable) {
      answers.push(answer);
      const item = await finished(browser, (await start(browser, `${origin}/file?name=${label}.txt&t=${label}`)).id);
      assert.equal(item.status, 'completed', label); assert.match(item.detail, reason, label);
      assert.equal(fs.readFileSync(item.path, 'utf8'), TEXT, label);
      if (label === 'stream') assert.equal(item.path, path.join(real(CHOSEN), 'stream.txt_Zone.Identifier'));
      else { assert.equal(real(path.dirname(item.path)), real(defaults), label); assert.match(item.detail, /saved in the download folder instead/, label); }
    }
    assert.equal(fs.readdirSync(path.join(CHOSEN, 'folder.txt')).length, 0);
    assert.equal(fs.existsSync(path.join(CHOSEN, 'missing')), false);
    assert.deepEqual(staging(), []);
    pass('network, folder, missing and stream answers or a failed dialog never escape; files land safely with a reason');

    stage = 'serialized dialogs';
    const first = deferred(); const second = deferred(); answers.push(first, second);
    const callsBefore = calls.length;
    const one = await start(browser, `${origin}/file?name=one.txt&t=one`);
    const two = await start(browser, `${origin}/file?name=two.txt&t=two`);
    await wait(() => record(browser, two.id).status === 'completed');
    await delay(300);
    assert.equal(calls.length, callsBefore + 1); assert.equal(open, 1);
    first.release(save(path.join(CHOSEN, 'one.txt')));
    await wait(() => calls.length === callsBefore + 2);
    second.release(CANCEL);
    assert.equal((await finished(browser, one.id)).path, path.join(real(CHOSEN), 'one.txt'));
    assert.equal((await finished(browser, two.id)).status, 'cancelled');
    assert.equal(maxOpen, 1);
    pass('Save As dialogs never stack: one per window, in download order');

    stage = 'audio continuity';
    const audio = browser.tabs.createTab(profile, { activate: false });
    await browser.tabs.navigate(audio, `${media.origin('site')}/media.html?t=save-as-audio`);
    await audio.contents.executeJavaScript("window.saveAudioTicks = 0; document.querySelector('audio').addEventListener('timeupdate', () => window.saveAudioTicks++); document.querySelector('audio').play()", true);
    await wait(() => audio.contents.isCurrentlyAudible());
    const audioBefore = await evaluate<number>(audio.contents, 'window.saveAudioTicks');
    await tab.contents.executeJavaScript("window.__saveAsMarker = 'kept'");
    const audioGate = deferred(); answers.push(audioGate);
    const during = await start(browser, `${origin}/file?name=during.txt&t=audio`);
    await delay(500);
    audioGate.release(save(path.join(CHOSEN, 'during.txt')));
    await finished(browser, during.id);
    assert.equal(await evaluate(tab.contents, 'window.__saveAsMarker'), 'kept');
    assert.ok(await evaluate<number>(audio.contents, 'window.saveAudioTicks') > audioBefore);
    assert.ok(audio.contents.isCurrentlyAudible());
    pass('an open Save As and its placement preserve page state and background audio');

    stage = 'window closed during dialog';
    const closing = new BrowserShell(ROOT, profile, status); closing.window.hide();
    await closing.open(`${origin}/page`);
    await wait(() => !closing.tabs.active!.contents.isLoading());
    const closeGate = deferred(); answers.push(closeGate);
    const closedBefore = slowClosed;
    const orphan = await start(closing, `${origin}/slow?name=orphan.bin&t=orphan`);
    await wait(() => record(closing, orphan.id).received > 0 && open === 1);
    assert.equal(calls.at(-1)!.window, closing.window);
    const owner = closing.window.id;
    closing.window.destroy();
    await wait(() => slowClosed > closedBefore);
    assert.equal(profile.downloads.list(owner).length, 0);
    closeGate.release(save(path.join(CHOSEN, 'orphan.bin')));
    await delay(400);
    assert.equal(fs.existsSync(path.join(CHOSEN, 'orphan.bin')), false);
    await wait(() => staging().length === 0);
    pass('closing a window with an open Save As cancels the transfer, keeps nothing and ignores the late answer');

    stage = 'private window';
    const prefsBefore = fs.readFileSync(path.join(STORE, PREFERENCES_FILE));
    const privateProfile = createPrivateProfile(shield);
    const privateBrowser = new BrowserShell(ROOT, privateProfile, status); privateBrowser.window.hide();
    await privateBrowser.open(`${origin}/page`);
    await wait(() => !privateBrowser.tabs.active!.contents.isLoading());
    assert.equal(privateBrowser.state().downloadAsk, false);
    const callsBeforePrivate = calls.length;
    const privatePlain = await finished(privateBrowser, (await start(privateBrowser, `${origin}/file?name=private-plain.txt&t=private-plain`)).id);
    assert.equal(calls.length, callsBeforePrivate); assert.equal(privatePlain.status, 'completed');
    await command(privateBrowser, { action: 'download-ask', enabled: true });
    assert.equal(privateBrowser.state().downloadAsk, true);
    answers.push(save(path.join(CHOSEN, 'private.txt')));
    const privateChosen = await finished(privateBrowser, (await start(privateBrowser, `${origin}/file?name=private.txt&t=private`)).id);
    assert.equal(privateChosen.path, path.join(real(CHOSEN), 'private.txt'));
    assert.equal(calls.at(-1)!.window, privateBrowser.window);
    assert.deepEqual(calls.at(-1)!.options.properties, ['showOverwriteConfirmation', 'dontAddToRecent']);
    assert.equal(browser.state().downloadAsk, true); // the normal profile's choice is separate
    assert.deepEqual(fs.readFileSync(path.join(STORE, PREFERENCES_FILE)), prefsBefore);
    const privateContents = privateBrowser.tabs.all.map((item) => item.contents);
    const privateOwner = privateBrowser.window.id;
    await privateBrowser.tabs.closeAll(); privateBrowser.window.destroy();
    await wait(() => privateContents.every((contents) => contents.isDestroyed()));
    await disposePrivateProfile(privateProfile);
    assert.equal(privateProfile.downloads.list(privateOwner).length, 0);
    assert.equal(fs.existsSync(privateChosen.path), true);
    pass('private windows have their own runtime choice, stay out of recent documents and never touch saved preferences');

    stage = 'disable ask';
    await evaluate(ui, "document.getElementById('download-ask').click()");
    await wait(() => !browser.state().downloadAsk);
    assert.equal(savedPrefs()['askDownloadDestination'], false);
    const callsBeforeOff = calls.length;
    const off = await finished(browser, (await start(browser, `${origin}/file?name=report.txt&t=off`)).id);
    assert.equal(calls.length, callsBeforeOff); assert.equal(path.basename(off.path), 'report (1).txt');
    pass('turning Ask off is saved and restores numbered default-folder saves');

    stage = 'ownership and teardown';
    await assert.rejects(other.command({ action: 'download-cancel', id: chosen.id }), /does not belong/);
    await assert.rejects(other.command({ action: 'download-reveal', id: chosen.id }), /does not belong/);
    assert.equal(profile.session.listenerCount('will-download'), 1);
    assert.equal(unexpected, 0); assert.equal(open, 0); assert.equal(maxOpen, 1);
    assert.deepEqual(staging(), []);
    pass('other windows cannot act on these downloads; one session handler; no unexpected or leftover dialogs');

    stage = 'BUG-064 private retained save and late close';
    const savePrivateProfile = createPrivateProfile(shield);
    const savePrivate = new BrowserShell(ROOT, savePrivateProfile, status); savePrivate.window.hide();
    const failedPrivateTarget = path.join(CHOSEN, 'private-locked.txt');
    fs.writeFileSync(failedPrivateTarget, 'existing private fixture');
    const unlockPrivate = await holdFixtureFile(failedPrivateTarget);
    try {
      await savePrivate.open(`${origin}/page`);
      await command(savePrivate, { action: 'downloads-panel', open: true });
      await command(savePrivate, { action: 'download-ask', enabled: true });
      answers.push(save(failedPrivateTarget));
      const failedPrivate = await finished(savePrivate, (await start(savePrivate, `${origin}/file?name=private-locked.txt&t=private-locked`)).id);
      assert.equal(failedPrivate.status, 'save-failed');
      const saveGate = deferred(); answers.push(saveGate);
      await command(savePrivate, { action: 'download-save-again', id: failedPrivate.id });
      await wait(() => record(savePrivate, failedPrivate.id).choosing && open === 1);
      assert.ok(calls.at(-1)!.options.properties!.includes('dontAddToRecent'));
      const privateViews = [savePrivate.ui.webContents, ...savePrivate.tabs.all.map((item) => item.contents)];
      savePrivate.window.destroy(); await wait(() => privateViews.every((contents) => contents.isDestroyed()));
      await disposePrivateProfile(savePrivateProfile);
      saveGate.release(save(path.join(CHOSEN, 'late-private.txt'))); await delay(150);
      assert.equal(fs.existsSync(path.join(CHOSEN, 'late-private.txt')), false);
      assert.equal(fs.readFileSync(failedPrivate.path, 'utf8'), TEXT); assert.match(zoneOf(failedPrivate.path), /ZoneId=3/);
      assert.equal(fs.readFileSync(failedPrivateTarget, 'utf8'), 'existing private fixture');
      assert.equal(savePrivateProfile.session.listenerCount('will-download'), 0);
      assert.equal(open, 0); assert.equal(answers.length, 0);
      pass('BUG-064: private Save again avoids recent documents, ignores a late closed-window answer and preserves retained bytes after disposal');
    } finally { await unlockPrivate(); if (!savePrivate.window.isDestroyed()) savePrivate.window.destroy(); }

    stage = 'BUG-064 retained-file substitution';
    const swapTarget = path.join(CHOSEN, 'substitution.txt'); fs.writeFileSync(swapTarget, 'existing destination');
    const unlockSwap = await holdFixtureFile(swapTarget);
    try {
      await command(browser, { action: 'downloads-panel', open: true });
      await command(browser, { action: 'download-ask', enabled: true });
      answers.push(save(swapTarget));
      const swap = await finished(browser, (await start(browser, `${origin}/file?name=substitution.txt&t=substitution`)).id);
      assert.equal(swap.status, 'save-failed');
      const gate = deferred(); answers.push(gate);
      await command(browser, { action: 'download-save-again', id: swap.id });
      await wait(() => record(browser, swap.id).choosing);
      const moved = path.join(CHOSEN, 'moved-retained-fixture.txt');
      fs.renameSync(swap.path, moved); fs.writeFileSync(swap.path, 'different fixture must not move');
      gate.release(save(path.join(CHOSEN, 'substituted-save.txt')));
      await wait(() => !record(browser, swap.id).choosing);
      assert.equal(record(browser, swap.id).status, 'interrupted');
      assert.equal(fs.existsSync(path.join(CHOSEN, 'substituted-save.txt')), false);
      assert.equal(fs.readFileSync(swap.path, 'utf8'), 'different fixture must not move');
      assert.equal(fs.readFileSync(moved, 'utf8'), TEXT);
      assert.equal(fs.readFileSync(swapTarget, 'utf8'), 'existing destination');
      pass('BUG-064: a file substituted during Save again is never adopted, moved or saved; destination and original retained bytes survive');
    } finally { await unlockSwap(); }

    stage = 'BUG-067 retained dialog at record limit';
    const bounded = new BrowserShell(ROOT, profile, status); bounded.window.hide();
    const boundedTarget = path.join(CHOSEN, 'bounded-locked.txt');
    fs.writeFileSync(boundedTarget, 'existing bounded fixture');
    const unlockBounded = await holdFixtureFile(boundedTarget);
    const boundedGate = deferred();
    try {
      await bounded.open(`${origin}/page`);
      await command(bounded, { action: 'downloads-panel', open: true });
      profile.downloads.setAskWhereToSave(true);
      answers.push(save(boundedTarget));
      const retained = await finished(bounded, (await start(bounded, `${origin}/file?name=bounded-locked.txt&t=bounded-retained`)).id);
      assert.equal(retained.status, 'save-failed');
      profile.downloads.setAskWhereToSave(false);
      // Actual Chromium downloads fill the owning window's bounded record history.
      for (let index = 0; index < 99; index++) {
        const item = await finished(bounded, (await start(bounded, `${origin}/file?name=bounded.txt&t=bounded-${index}`)).id);
        assert.equal(item.status, 'completed');
      }
      assert.equal(bounded.state().downloads.length, 100);
      answers.push(boundedGate);
      await command(bounded, { action: 'download-save-again', id: retained.id });
      await wait(() => record(bounded, retained.id).choosing && open === 1);
      const previousId = bounded.state().downloads.at(-1)!.id;
      bounded.tabs.active!.contents.downloadURL(`${origin}/file?name=bounded-new.txt&t=bounded-new`);
      await wait(() => bounded.state().downloads.at(-1)!.id > previousId && bounded.state().downloads.at(-1)!.status === 'completed');
      assert.ok(record(bounded, retained.id), 'pruning must keep the row owning the open Save again dialog');
      assert.equal(bounded.state().downloads.length, 100);
      await unlockBounded();
      boundedGate.release(save(boundedTarget));
      await wait(() => record(bounded, retained.id).status === 'completed' && !record(bounded, retained.id).choosing);
      assert.equal(fs.readFileSync(boundedTarget, 'utf8'), TEXT);
      assert.equal(fs.existsSync(retained.path), false);
      assert.match(zoneOf(boundedTarget), /ZoneId=3/);
      assert.equal(requests.filter((request) => request.includes('t=bounded-retained')).length, 1);
      pass('BUG-067: bounded history keeps an open retained Save again row while pruning idle records; the answer saves the original transfer');
    } finally {
      bounded.window.destroy(); boundedGate.release(CANCEL); await unlockBounded();
    }
    stage = 'BUG-070 pending Save As admission';
    await checkSaveQueue(ROOT, profile, status, shield, origin, retryAudio.contents, CHOSEN);
    pass('BUG-070: eight unanswered saves bound admission and 100-row history; bytes, owned dialogs, recovery, private isolation and audio survive');
  } catch (error: unknown) {
    console.error(`Failure during ${stage}:`, error);
    const rendered = await evaluate(ui, "({ panelHidden: document.getElementById('downloads-panel').hidden, rows: [...document.querySelectorAll('#download-list article')].map((row) => ({ id: row.dataset.id, text: row.textContent, reveal: row.querySelector('[data-action=download-reveal]').hidden })) })").catch(() => 'unavailable');
    console.error('Save As evidence', JSON.stringify({ main: browser.window.isDestroyed() ? [] : browser.state().downloads.map(({ id, status, choosing, active, path: file, detail }) => ({ id, status, choosing, active, file, detail })), rendered, calls: calls.length, open }, null, 1));
    throw error;
  } finally {
    dialog.showSaveDialog = originalDialog;
    for (const shell of [browser, other]) if (!shell.window.isDestroyed()) shell.window.destroy();
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve()));
    await media.stop();
  }
}

const timeout = setTimeout(() => { console.error(`Save As suite timed out during: ${stage}`); app.exit(1); }, 120000);
void run().then(() => {
  if (uncaught) { app.exit(1); return; }
  clearTimeout(timeout); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/save-as-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Save As summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(error); app.exit(1); });
