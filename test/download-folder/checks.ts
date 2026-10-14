/** Shared source/ASAR checks: actual transfers and UI; only picker answers are stubbed. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { dialog, type OpenDialogOptions, type OpenDialogReturnValue, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { PreferenceStore } from '../../src/main/preferences';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import type { HorizonShield } from '../../src/main/shield/shield';
import type { BrowserCommand, BrowserState, DownloadState, ShieldStatus } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FixtureServer } from '../fixtures/server';
import { listenLoopback } from '../fixtures/loopback';

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const evaluate = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
type Answer = OpenDialogReturnValue | Error | Promise<OpenDialogReturnValue>;
const answer = (folder: string): OpenDialogReturnValue => ({ canceled: false, filePaths: [folder] });
const CANCEL: OpenDialogReturnValue = { canceled: true, filePaths: [] };

export async function downloadFolderChecks(root: string, data: string, shield: HorizonShield, status: ShieldStatus, artifacts = path.join(root, 'test-results')): Promise<string[]> {
  const results: string[] = []; let stage = 'startup';
  const pass = (label: string): void => { results.push(label); console.log(`PASS [download-folder] ${label}`); };
  const wait = async (predicate: () => boolean | Promise<boolean>): Promise<void> => {
    const end = Date.now() + 15000;
    while (Date.now() < end) { if (await predicate()) return; await delay(40); }
    throw new Error(`Download folder timeout: ${stage}`);
  };
  const folders = ['Folder A with spaces 音乐', 'Folder B', 'Folder C'].map((name) => path.join(data, name));
  for (const folder of folders) fs.mkdirSync(folder, { recursive: true });
  const [a, b, c] = folders as [string, string, string];
  const storePath = path.join(data, 'folder-preferences'); const preferences = PreferenceStore.open(storePath);
  const savedFile = path.join(storePath, 'preferences.json');
  const profile = createNormalProfile(shield, 'persist:download-folder-checks');
  const browser = new BrowserShell(root, profile, status, preferences);
  const other = new BrowserShell(root, profile, status);
  const opened: BrowserShell[] = [browser, other]; const privates: BrowsingProfile[] = [];
  const ui = browser.ui.webContents;
  const command = (shell: BrowserShell, value: BrowserCommand): Promise<BrowserState> => evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify(value)})`);
  const defaults = profile.downloads.defaultFolder;
  const calls: Array<{ owner: unknown; options: OpenDialogOptions }> = []; const answers: Answer[] = [];
  const originalPicker = dialog.showOpenDialog.bind(dialog); const originalSave = dialog.showSaveDialog.bind(dialog);
  dialog.showOpenDialog = async (...args: unknown[]): Promise<OpenDialogReturnValue> => {
    calls.push({ owner: args[0], options: args[1] as OpenDialogOptions });
    const next = answers.shift(); assert.ok(next, 'unexpected folder picker');
    if (next instanceof Error) throw next;
    return await next;
  };
  const fixture = new FixtureServer(); await fixture.start();
  const server = http.createServer((request, response) => {
    const slow = request.url === '/slow';
    response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="fixture.txt"',
      'content-length': slow ? 1024 * 1024 : 12, 'cache-control': 'no-store' });
    if (!slow) { response.end('folder bytes'); return; }
    let sent = 0;
    const timer = setInterval(() => {
      sent += 65536;
      if (sent === 1024 * 1024) { clearInterval(timer); response.end(Buffer.alloc(65536)); }
      else response.write(Buffer.alloc(65536));
    }, 100);
    response.on('close', () => clearInterval(timer));
  });
  await listenLoopback(server); const url = `http://site.localhost:${(server.address() as AddressInfo).port}`;
  const record = (shell: BrowserShell, id: number): DownloadState => shell.state().downloads.find((entry) => entry.id === id)!;
  const start = async (shell = browser, slow = false): Promise<DownloadState> => {
    const before = shell.state().downloads.length; shell.tabs.active!.contents.downloadURL(`${url}/${slow ? 'slow' : 'file'}`);
    await wait(() => shell.state().downloads.length > before); return shell.state().downloads.at(-1)!;
  };
  const finished = async (shell: BrowserShell, id: number): Promise<DownloadState> => {
    await wait(() => { const entry = record(shell, id); return !entry.active && !entry.choosing && entry.status !== 'progressing'; });
    return record(shell, id);
  };
  const choose = async (selected: Answer, shell = browser): Promise<void> => {
    answers.push(selected); await command(shell, { action: 'download-folder-choose' });
    await wait(() => !shell.state().downloadFolderState.busy);
  };
  const close = async (shell: BrowserShell): Promise<void> => {
    if (shell.window.isDestroyed()) return;
    const contents = [shell.ui.webContents, ...shell.tabs.all.map((tab) => tab.contents)];
    if (!shell.window.isDestroyed()) shell.window.destroy();
    await wait(() => contents.every((item) => item.isDestroyed()));
  };
  try {
    await browser.open(`${fixture.origin('site')}/annoyance.html?t=folder-media`); await other.open();
    const tab = browser.tabs.active!; await wait(() => !tab.contents.isLoading());
    await tab.contents.executeJavaScript("window.folderAudioTicks = 0; document.querySelector('audio').addEventListener('timeupdate', () => window.folderAudioTicks++); document.querySelector('audio').play()", true);
    await wait(() => tab.contents.isCurrentlyAudible());
    const marker = await evaluate<number>(tab.contents, 'window.pageMarker');
    const ticks = await evaluate<number>(tab.contents, 'window.folderAudioTicks');

    stage = 'keyboard folder choice';
    await assert.rejects(command(browser, { action: 'download-folder-choose' }), /Open Downloads first/);
    await command(browser, { action: 'downloads-panel', open: true });
    assert.equal(browser.state().downloadFolderState.custom, false);
    answers.push(answer(a));
    browser.window.show(); browser.window.focus(); ui.focus();
    await evaluate(ui, "document.getElementById('download-folder-change').focus()");
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Space' }); ui.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
    await wait(() => calls.length === 1 && !browser.state().downloadFolderState.busy);
    assert.equal(calls[0]!.owner, browser.window); assert.deepEqual(calls[0]!.options.properties, ['openDirectory']);
    assert.equal(browser.state().downloadFolder, fs.realpathSync(a)); assert.equal(other.state().downloadFolder, fs.realpathSync(a));
    assert.equal(PreferenceStore.open(storePath).values.downloadFolder, fs.realpathSync(a));
    pass('keyboard Change folder opens an owned directory picker, saves a Unicode path and updates profile windows');

    stage = 'actual custom transfers';
    fs.writeFileSync(path.join(a, 'fixture.txt'), 'existing owner fixture');
    const first = await finished(browser, (await start()).id);
    assert.equal(first.status, 'completed'); assert.equal(first.path, path.join(fs.realpathSync(a), 'fixture (1).txt'));
    assert.equal(fs.readFileSync(first.path, 'utf8'), 'folder bytes'); assert.equal(fs.readFileSync(path.join(a, 'fixture.txt'), 'utf8'), 'existing owner fixture');
    assert.match(fs.readFileSync(`${first.path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    pass('Chromium saves exact bytes to the selected folder, preserves existing files and keeps NTFS ZoneId=3');

    stage = 'running transfer snapshot';
    const running = await start(browser, true); await wait(() => record(browser, running.id).received > 0);
    await choose(answer(b)); const completed = await finished(browser, running.id);
    assert.equal(path.dirname(completed.path), fs.realpathSync(a)); assert.equal(fs.statSync(completed.path).size, 1024 * 1024);
    const second = await finished(browser, (await start()).id); assert.equal(path.dirname(second.path), fs.realpathSync(b));
    pass('changing folders preserves the destination of an active transfer and applies to the next download');

    stage = 'picker and Save As serialization';
    let release!: (value: OpenDialogReturnValue) => void;
    answers.push(new Promise<OpenDialogReturnValue>((resolve) => { release = resolve; }));
    await command(browser, { action: 'download-ask', enabled: true });
    await command(browser, { action: 'download-folder-choose' });
    let saves = 0;
    dialog.showSaveDialog = (...args: unknown[]) => {
      saves++; assert.equal(args[0], browser.window);
      assert.equal(path.dirname((args[1] as Electron.SaveDialogOptions).defaultPath!), fs.realpathSync(b));
      return Promise.reject(new Error('fixture Save As cannot open'));
    };
    const queued = await start(); await delay(150); assert.equal(saves, 0);
    await assert.rejects(command(other, { action: 'download-folder-reset' }), /Open Downloads first/);
    await assert.rejects(command(browser, { action: 'download-folder-reset' }), /Finish the open download dialog/);
    release(answer(c)); const fallback = await finished(browser, queued.id);
    assert.equal(saves, 1); assert.equal(path.dirname(fallback.path), fs.realpathSync(b));
    assert.match(fallback.detail, /save dialog could not open/);
    await command(browser, { action: 'download-ask', enabled: false }); dialog.showSaveDialog = originalSave;
    pass('Save As waits for the folder picker; already-started staging, suggestion and fallback retain their original folder');

    stage = 'cancel and invalid answers';
    const beforeInvalid = fs.readFileSync(savedFile);
    fs.writeFileSync(path.join(data, 'not-a-folder.txt'), 'fixture');
    for (const bad of [CANCEL, answer(path.join(data, 'missing')), answer('\\\\server\\share'), answer(path.join(data, 'not-a-folder.txt')), new Error('picker unavailable')]) {
      await choose(bad); assert.equal(profile.downloads.folder, fs.realpathSync(c));
      assert.deepEqual(fs.readFileSync(savedFile), beforeInvalid); assert.ok(browser.state().downloadFolderState.notice);
    }
    pass('cancel, unavailable picker and invalid/file/network answers preserve the selected folder and saved bytes');

    stage = 'unavailable chosen folder';
    fs.rmdirSync(c); const unavailable = await finished(browser, (await start()).id);
    assert.equal(unavailable.status, 'interrupted'); assert.match(unavailable.detail, /unavailable/);
    assert.equal(fs.existsSync(c), false); assert.equal(profile.downloads.folder, c);
    await command(browser, { action: 'download-folder-reset' });
    assert.equal(profile.downloads.folder, defaults); assert.equal(PreferenceStore.open(storePath).values.downloadFolder, null);
    const reset = await finished(browser, (await start()).id); assert.equal(path.dirname(reset.path), fs.realpathSync(defaults));
    pass('a removed chosen folder fails visibly without silent fallback or recreation; Reset saves and restores the Windows default');

    stage = 'restored choice before download';
    await choose(answer(a));
    const reopened = PreferenceStore.open(storePath);
    const restartedProfile = createNormalProfile(shield, 'persist:download-folder-restart');
    restartedProfile.downloads.setFolder(reopened.values.downloadFolder);
    const restarted = new BrowserShell(root, restartedProfile, status, reopened); opened.push(restarted);
    await restarted.open(); const restored = await finished(restarted, (await start(restarted)).id);
    assert.equal(path.dirname(restored.path), fs.realpathSync(a));
    pass('saved normal-folder choice survives store reopen and applies before the first transfer');

    stage = 'failed preference save';
    const failedStorePath = path.join(data, 'failed-folder-preferences'); fs.mkdirSync(failedStorePath);
    fs.mkdirSync(path.join(failedStorePath, 'preferences.json'));
    const failedStore = PreferenceStore.open(failedStorePath);
    const failedShell = new BrowserShell(root, restartedProfile, status, failedStore); opened.push(failedShell);
    await failedShell.open(); await command(failedShell, { action: 'downloads-panel', open: true });
    await choose(answer(b), failedShell);
    assert.equal(failedShell.state().downloadFolder, fs.realpathSync(b)); assert.equal(failedShell.state().preferences.saved, false);
    await wait(async () => (await evaluate<string>(failedShell.ui.webContents, "document.getElementById('download-folder-note').textContent")).includes('not saved'));
    assert.ok(fs.lstatSync(path.join(failedStorePath, 'preferences.json')).isDirectory());
    pass('failed preference writes keep a working run-only folder choice and show that it was not saved');

    stage = 'private independence';
    const savedNormal = fs.readFileSync(savedFile);
    const privateProfile = createPrivateProfile(shield); privates.push(privateProfile);
    const privateBrowser = new BrowserShell(root, privateProfile, status); opened.push(privateBrowser);
    await privateBrowser.open(); await command(privateBrowser, { action: 'downloads-panel', open: true });
    assert.equal(privateBrowser.state().downloadFolderState.custom, false);
    await choose(answer(b), privateBrowser);
    assert.ok(calls.at(-1)!.options.properties!.includes('dontAddToRecent'));
    const privateFile = await finished(privateBrowser, (await start(privateBrowser)).id);
    assert.equal(path.dirname(privateFile.path), fs.realpathSync(b)); assert.deepEqual(fs.readFileSync(savedFile), savedNormal);
    const privateOwner = privateBrowser.window.id;
    await close(privateBrowser); await disposePrivateProfile(privateProfile); privates.splice(privates.indexOf(privateProfile), 1);
    assert.equal(fs.existsSync(privateFile.path), true); assert.equal(privateProfile.downloads.folderState(privateOwner).custom, false);
    const freshPrivate = createPrivateProfile(shield); privates.push(freshPrivate);
    assert.equal(freshPrivate.downloads.folderState(0).custom, false);
    pass('private selection is independent, omitted from recent documents and forgotten on disposal; saved downloads remain');

    stage = 'late picker answer';
    const late = new BrowserShell(root, profile, status, preferences); opened.push(late);
    await late.open(); await command(late, { action: 'downloads-panel', open: true });
    let lateRelease!: (value: OpenDialogReturnValue) => void;
    answers.push(new Promise<OpenDialogReturnValue>((resolve) => { lateRelease = resolve; }));
    await command(late, { action: 'download-folder-choose' }); await close(late);
    lateRelease(answer(b)); await delay(100);
    assert.equal(profile.downloads.folder, fs.realpathSync(a)); assert.deepEqual(fs.readFileSync(savedFile), savedNormal);
    assert.equal(browser.state().downloadFolderState.busy, false);
    pass('closing the owning window invalidates a late folder answer without changing other windows or preferences');

    stage = 'minimum controls and media';
    browser.window.setContentSize(640, 400); await command(browser, { action: 'downloads-panel', open: true });
    await wait(async () => evaluate(ui, "!document.getElementById('downloads-panel').hidden"));
    const geometry = await evaluate<boolean>(ui, `['download-folder-change','download-folder-reset'].every((id) => { const el=document.getElementById(id); el.scrollIntoView({block:'nearest'}); const r=el.getBoundingClientRect(); return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight; })`);
    assert.equal(geometry, true);
    await captureArtifact(ui, path.join(artifacts, 'download-folder-minimum.png'));
    assert.equal(await evaluate<number>(tab.contents, 'window.pageMarker'), marker);
    assert.ok(await evaluate<number>(tab.contents, 'window.folderAudioTicks') > ticks);
    // Require fresh progress at the end as well as progress across all operations.
    const finalTicks = await evaluate<number>(tab.contents, 'window.folderAudioTicks');
    await wait(async () => evaluate<boolean>(tab.contents, `window.folderAudioTicks > ${finalTicks} && !document.querySelector('audio').paused && !document.querySelector('audio').ended`));
    assert.ok(tab.contents.isCurrentlyAudible());
    assert.equal(fixture.seen('folder-media').filter((request) => request.path === '/annoyance.html').length, 1);
    assert.equal(profile.session.listenerCount('will-download'), 1); assert.equal(answers.length, 0);
    pass('minimum-size folder controls remain reachable; started audio/document and the single download handler survive all changes');
    return results;
  } catch (error: unknown) { console.error(`Folder failure during ${stage}:`, error); throw error; }
  finally {
    dialog.showOpenDialog = originalPicker; dialog.showSaveDialog = originalSave;
    for (const shell of opened) await close(shell);
    for (const privateProfile of privates) await disposePrivateProfile(privateProfile);
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); await fixture.stop();
  }
}
