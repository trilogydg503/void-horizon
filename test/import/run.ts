/** Phase 3c: real trusted UI, worker parsing, isolated disk and server-observed navigation. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, type OpenDialogReturnValue, type WebContents } from 'electron';
import { BOOKMARKS_BACKUP, BOOKMARKS_FILE, BookmarkStore } from '../../src/main/bookmarks';
import { IMPORT_MAX_BYTES } from '../../src/main/bookmark-html';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { HISTORY_FILE, HistoryStore } from '../../src/main/history';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState, ShieldStatus } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FIXTURE_FILTERS, FixtureServer } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-import-'));
app.setPath('userData', path.join(temporary, 'profile'));
const STORE = path.join(temporary, 'app-data');
app.on('window-all-closed', () => undefined);
const results: string[] = []; let stage = 'startup';
process.on('uncaughtException', (error) => { console.error(`FAIL [import] ${stage}`, error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) { if (await predicate()) return; await delay(50); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string, gesture = false): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try { return await Promise.race([contents.executeJavaScript(code, gesture) as Promise<T>, new Promise<T>((_resolve, reject) => { timer = setTimeout(() => reject(new Error(`Renderer timeout: ${stage}`)), 8000); })]); }
  finally { clearTimeout(timer); }
}
const command = (shell: BrowserShell, payload: BrowserCommand): Promise<BrowserState> => evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
const click = (shell: BrowserShell, id: string): Promise<void> => evaluate(shell.ui.webContents, `document.getElementById(${JSON.stringify(id)}).click()`);
function pass(name: string): void { results.push(name); console.log(`PASS [import] ${name}`); stage = `after ${name}`; }
const link = (url: string, title: string): string => `<DT><A HREF="${url.replace(/&/g, '&amp;')}">${title}</A>`;
const html = (content: string): string => `<!DOCTYPE NETSCAPE-Bookmark-file-1><META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8"><DL><p>${content}</DL><p>`;
function file(name: string, data: string | Buffer): string { const target = path.join(temporary, name); fs.writeFileSync(target, data); return target; }

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Fixture', version: 'test' }], detail: '' };
  const library = { bookmarks: BookmarkStore.open(STORE), history: HistoryStore.open(STORE) };
  library.bookmarks.toggle('https://existing.test/', 'Existing owner title', 1);
  const profile = createNormalProfile(shield, 'persist:import-main');
  const shell = new BrowserShell(ROOT, profile, status, undefined, undefined, library);
  const shells: BrowserShell[] = [shell]; let privateProfile: BrowsingProfile | undefined;
  const originalDialog = dialog.showOpenDialog.bind(dialog);
  let pickerCalls = 0; let selection: OpenDialogReturnValue = { canceled: true, filePaths: [] };
  let deferredPicker: Promise<OpenDialogReturnValue> | undefined;
  dialog.showOpenDialog = async (...args: Parameters<typeof dialog.showOpenDialog>): Promise<OpenDialogReturnValue> => {
    pickerCalls++; const options = args.at(-1) as Electron.OpenDialogOptions;
    assert.deepEqual(options.properties, ['openFile', 'dontAddToRecent']);
    assert.deepEqual(options.filters, [{ name: 'Bookmark HTML export', extensions: ['html', 'htm'] }]);
    return deferredPicker ?? selection;
  };
  const bookmarkFile = path.join(STORE, BOOKMARKS_FILE);
  const prepare = async (target: string): Promise<void> => {
    stage = `prepare ${path.basename(target)}`; selection = { canceled: false, filePaths: [target] };
    try {
      await wait(async () => await evaluate(shell.ui.webContents, "!document.getElementById('bookmark-import-choose').disabled"));
      await click(shell, 'bookmark-import-choose');
      await wait(() => ['ready', 'failed'].includes(shell.state().bookmarkImport!.phase));
    } catch (error: unknown) {
      console.error('Import timing evidence', { main: shell.state().bookmarkImport!.phase,
        rendered: await evaluate(shell.ui.webContents, "({disabled:document.getElementById('bookmark-import-choose').disabled, detail:document.getElementById('bookmark-import-detail').textContent})") });
      throw error;
    }
  };
  const close = async (target: BrowserShell): Promise<void> => {
    const owned = [target.ui.webContents, ...target.tabs.all.map(tab => tab.contents)];
    target.window.destroy(); await wait(() => owned.every(contents => contents.isDestroyed()));
  };
  try {
    await shell.open(`${fixture.origin('site')}/page-tools.html?t=import-audio`); shell.window.show();
    const playing = shell.tabs.active!;
    await evaluate(playing.contents, "document.getElementById('a').play()", true);
    await wait(() => playing.contents.isCurrentlyAudible());
    const marker = await evaluate<number>(playing.contents, 'window.pageMarker');
    const before = fs.readFileSync(bookmarkFile);
    await command(shell, { action: 'bookmarks-panel', open: true });
    const originalCommand = shell.command.bind(shell);
    shell.command = async payload => {
      const snapshot = await originalCommand(payload);
      if (payload.action === 'bookmark-import-choose') await delay(150);
      return snapshot;
    };
    await click(shell, 'bookmark-import-choose'); await wait(() => shell.state().bookmarkImport!.phase === 'idle');
    await delay(250);
    assert.equal(await evaluate(shell.ui.webContents, "document.getElementById('bookmark-import-choose').disabled"), false);
    assert.equal(await evaluate(shell.ui.webContents, "document.getElementById('bookmark-import-preview').hidden"), true);
    shell.command = originalCommand;
    pass('a deliberately delayed choose response cannot overwrite the newer cancelled UI state');
    assert.deepEqual(fs.readFileSync(bookmarkFile), before);
    pass('native picker cancellation saves nothing and retains playing page');

    const target = `${fixture.origin('site')}/basic.html?t=import-open`;
    const exportFile = file('Brave bookmark export with spaces.html', html(
      '<DT><H3>Folder</H3><DL>' + link(target, '&lt;img src=x onerror=boom&gt; ‮Imported &amp; title') + '</DL>' +
      link('https://existing.test/', 'Replace owner title') + link(target, 'Second') +
      link('https://hidden.onion/', 'Separate network') + link('javascript:alert(1)', 'Script URL') +
      `<script>window.pwned=1;fetch('${fixture.origin('cdn')}/import-leak?t=import-leak')</script><img src="${fixture.origin('cdn')}/import-leak?t=import-leak">`));
    await prepare(exportFile);
    const preview = shell.state().bookmarkImport!;
    assert.equal(preview.phase, 'ready'); assert.equal(preview.total, 5); assert.equal(preview.additions, 1);
    assert.equal(preview.duplicates, 2); assert.equal(preview.invalid, 2); assert.equal(preview.canConfirm, true);
    assert.equal(preview.filename, path.basename(exportFile)); assert.equal(preview.sample.length, 1);
    assert.deepEqual(fs.readFileSync(bookmarkFile), before);
    assert.equal(await evaluate(shell.ui.webContents, "document.querySelector('#bookmark-import-sample img') === null && !window.pwned"), true);
    assert.match(await evaluate<string>(shell.ui.webContents, "document.getElementById('bookmark-import-sample').textContent"), /<img src=x onerror=boom> Imported & title/);
    assert.equal(fixture.seen('import-leak').length, 0); assert.equal(fixture.seen('import-open').length, 0);
    assert.equal(playing.contents.isCurrentlyAudible(), true); assert.equal(await evaluate(playing.contents, 'window.pageMarker'), marker);
    await evaluate(shell.ui.webContents, 'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    await delay(150);
    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/import-preview.png'));
    pass('off-thread inert preview decodes/validates counts and hostile labels without saving, fetching resources or interrupting audio');

    shell.window.setContentSize(640, 400); await delay(150);
    assert.equal(await evaluate(shell.ui.webContents, "(() => {const p=document.getElementById('bookmarks-panel').getBoundingClientRect();return p.right<=innerWidth && p.bottom<=innerHeight})()"), true);
    await evaluate(shell.ui.webContents, "document.getElementById('bookmark-import-confirm').focus(); document.getElementById('bookmark-import-confirm').scrollIntoView({block:'nearest'})");
    assert.equal(await evaluate(shell.ui.webContents, "(() => {const r=document.getElementById('bookmark-import-confirm').getBoundingClientRect();return r.right<=innerWidth && r.bottom<=innerHeight && document.activeElement.id==='bookmark-import-confirm'})()"), true);
    pass('minimum 640×400 panel scrolls to keyboard-focusable confirmation controls');

    const cancelledToken = preview.token!; await click(shell, 'bookmark-import-cancel');
    await assert.rejects(command(shell, { action: 'bookmark-import-confirm', token: cancelledToken }));
    assert.deepEqual(fs.readFileSync(bookmarkFile), before);
    await prepare(exportFile); const closedToken = shell.state().bookmarkImport!.token!;
    await command(shell, { action: 'bookmarks-panel', open: false });
    assert.equal(shell.state().bookmarkImport!.phase, 'idle');
    await assert.rejects(command(shell, { action: 'bookmark-import-confirm', token: closedToken }));
    pass('Cancel and panel closure discard staging and reject stale confirmation tokens');

    await command(shell, { action: 'bookmarks-panel', open: true }); await prepare(exportFile);
    const token = shell.state().bookmarkImport!.token!;
    const otherStore = path.join(temporary, 'other-app-data');
    fs.mkdirSync(otherStore, { recursive: true });
    fs.writeFileSync(path.join(otherStore, HISTORY_FILE), '{"schema":99,"entries":[]}');
    const other = new BrowserShell(ROOT, createNormalProfile(shield, 'persist:import-other'), status, undefined, undefined,
      { bookmarks: BookmarkStore.open(otherStore), history: HistoryStore.open(otherStore) }); shells.push(other); await other.open();
    await command(other, { action: 'bookmarks-panel', open: true });
    assert.equal(other.state().library.saved, false);
    assert.equal(await evaluate(other.ui.webContents, "document.getElementById('bookmark-import-choose').disabled"), false);
    await click(other, 'bookmark-import-choose');
    await wait(() => other.state().bookmarkImport!.phase === 'ready');
    assert.equal(other.state().bookmarkImport!.canConfirm, true);
    assert.match(await evaluate<string>(other.ui.webContents, "document.getElementById('bookmarks-note').textContent"), /^Saved for this profile\./);
    await command(other, { action: 'history-panel', open: true });
    assert.match(await evaluate<string>(other.ui.webContents, "document.getElementById('history-note').textContent"), /^Not saved:/);
    await command(other, { action: 'bookmarks-panel', open: true });
    pass('read-only history does not disable a healthy bookmark store or its import button');
    await assert.rejects(command(other, { action: 'bookmark-import-confirm', token }));
    assert.equal(fs.existsSync(path.join(otherStore, BOOKMARKS_FILE)), false);
    await close(other); shell.window.show(); shell.window.focus();
    await click(shell, 'bookmark-import-confirm'); await wait(() => shell.state().bookmarkImport!.phase === 'done');
    assert.equal(library.bookmarks.size, 2); assert.equal(library.bookmarks.find(1)!.title, 'Existing owner title');
    assert.deepEqual(fs.readFileSync(path.join(STORE, BOOKMARKS_BACKUP)), before);
    assert.equal(BookmarkStore.open(STORE).size, 2);
    await assert.rejects(command(shell, { action: 'bookmark-import-confirm', token }));
    assert.equal(playing.contents.isCurrentlyAudible(), true); assert.equal(await evaluate(playing.contents, 'window.pageMarker'), marker);
    assert.equal(fixture.seen('import-audio').filter(item => item.path === '/page-tools.html').length, 1);
    pass('explicit confirmation atomically merges once, preserves existing titles/backup and survives restart; tokens belong to their window');

    // Opening in a fresh tab preserves the original playing tab and uses existing navigation policy.
    await command(shell, { action: 'new-tab' }); await command(shell, { action: 'bookmarks-panel', open: true });
    const imported = library.bookmarks.list().find(item => item.url === target)!;
    await command(shell, { action: 'bookmark-open', id: imported.id });
    await wait(() => !shell.tabs.active!.contents.isLoading());
    assert.equal(fixture.seen('import-open', 'ads').length, 0); assert.ok(fixture.seen('import-open', 'cdn').length > 0);
    assert.equal(await evaluate(shell.tabs.active!.contents, "getComputedStyle(document.getElementById('ad-banner')).display"), 'none');
    assert.equal(playing.contents.isCurrentlyAudible(), true);
    pass('an imported bookmark opens through the protected navigation path; blocked requests never reach the server and cosmetics apply');

    await command(shell, { action: 'bookmarks-panel', open: true });
    const saved = fs.readFileSync(bookmarkFile);
    for (const [name, data] of [['invalid.html', '<a href="https://bad.test/">not export</a>'], ['oversized.html', Buffer.alloc(IMPORT_MAX_BYTES + 1)], ['encoding.html', Buffer.from([255, 254, 65, 0])]] as const) {
      await prepare(file(name, data)); assert.equal(shell.state().bookmarkImport!.phase, 'failed');
      assert.equal(shell.state().bookmarkImport!.token, null); assert.deepEqual(fs.readFileSync(bookmarkFile), saved);
    }
    await prepare(file('empty.html', html(''))); assert.equal(shell.state().bookmarkImport!.additions, 0); assert.equal(shell.state().bookmarkImport!.canConfirm, false);
    await prepare(exportFile); assert.equal(shell.state().bookmarkImport!.additions, 0); assert.equal(shell.state().bookmarkImport!.canConfirm, false);
    pass('malformed, oversized, invalid-encoding, empty and duplicate-only exports cannot change saved bookmarks');

    await prepare(file('bounded preview.html', html(Array.from({ length: 101 }, (_, i) => link(`https://preview${i}.test/`, `Bookmark ${i}`)).join(''))));
    assert.equal(shell.state().bookmarkImport!.additions, 101);
    assert.equal(shell.state().bookmarkImport!.sample.length, 100);
    assert.equal(await evaluate(shell.ui.webContents, "document.getElementById('bookmark-import-sample').children.length"), 100);
    await click(shell, 'bookmark-import-cancel'); assert.deepEqual(fs.readFileSync(bookmarkFile), saved);
    pass('preview payload and rendered rows are capped at 100 while complete import counts remain accurate');

    const failureExport = file('write failure.html', html(link('https://failure.test/', 'Unsaved')));
    await prepare(failureExport);
    const temporaryWrite = path.join(STORE, `${BOOKMARKS_FILE}.${process.pid}.tmp`); fs.mkdirSync(temporaryWrite);
    await click(shell, 'bookmark-import-confirm'); await wait(() => shell.state().bookmarkImport!.phase === 'failed');
    assert.match(shell.state().bookmarkImport!.detail, /Nothing was imported/);
    assert.equal(library.bookmarks.size, 2); assert.deepEqual(fs.readFileSync(bookmarkFile), saved);
    fs.rmdirSync(temporaryWrite);
    pass('failed atomic save reports an honest error and retains both the live and saved bookmark lists');

    await prepare(failureExport); library.bookmarks.toggle('https://failure.test/', 'Another explicit choice');
    assert.equal(shell.state().bookmarkImport!.additions, 0); assert.equal(shell.state().bookmarkImport!.canConfirm, false);
    pass('preview recomputes duplicates against current profile state before confirmation');

    privateProfile = createPrivateProfile(shield);
    const privateShell = new BrowserShell(ROOT, privateProfile, status); shells.push(privateShell); await privateShell.open();
    const calls = pickerCalls; const snapshot = fs.readFileSync(bookmarkFile);
    assert.equal(privateShell.state().bookmarkImport, null);
    for (const payload of [{ action: 'bookmark-import-choose' }, { action: 'bookmark-import-cancel' }, { action: 'bookmark-import-confirm', token }] as BrowserCommand[]) await assert.rejects(command(privateShell, payload));
    assert.equal(pickerCalls, calls); assert.deepEqual(fs.readFileSync(bookmarkFile), snapshot);
    assert.equal(await evaluate(privateShell.ui.webContents, "document.getElementById('bookmarks').hidden"), true);
    pass('private windows cannot prepare or confirm imports, launch a picker or alter normal-profile files');

    let resolvePicker!: (value: OpenDialogReturnValue) => void;
    deferredPicker = new Promise(resolve => { resolvePicker = resolve; });
    await command(shell, { action: 'bookmark-import-choose' });
    assert.equal(shell.state().bookmarkImport!.phase, 'choosing');
    await command(shell, { action: 'bookmark-import-cancel' });
    resolvePicker({ canceled: false, filePaths: [failureExport] }); await delay(250);
    assert.equal(shell.state().bookmarkImport!.phase, 'idle');
    deferredPicker = undefined;
    pass('late picker results after cancellation cannot resurrect a preview');

    deferredPicker = new Promise(resolve => { resolvePicker = resolve; });
    await command(shell, { action: 'bookmark-import-choose' }); await close(shell);
    resolvePicker({ canceled: false, filePaths: [failureExport] }); await delay(250);
    pass('owner destruction cancels staging and ignores late picker completion without lifecycle errors');
  } finally {
    dialog.showOpenDialog = originalDialog;
    for (const owned of shells) if (!owned.window.isDestroyed()) await close(owned);
    if (privateProfile) await disposePrivateProfile(privateProfile);
    await fixture.stop();
  }
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/import-results.json'), JSON.stringify({ passed: results.length, results, runtime: process.versions }, null, 2));
  console.log(`Import summary: ${results.length} PASS`);
}
const deadline = setTimeout(() => { console.error(`Import suite timeout: ${stage}`); app.exit(1); }, 120000);
void run().then(() => { clearTimeout(deadline); app.exit(0); }).catch((error: unknown) => { console.error(`FAIL [import] ${stage}`, error); app.exit(1); });
