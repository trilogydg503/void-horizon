/**
 * Updater U3 (docs/UPDATES.md): About panel + app updater in the real browser shell, with
 * the real utility-process worker, a TEMP install and share (real keygen/publish) and a
 * playing fixture page. Only quitting, the helper launch and the native dialog answer are
 * test seams, so this process never restarts itself.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, webContents, type WebContents } from 'electron';
import { BrowserWindows } from '../../src/main/browser-windows';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { initializeShield } from '../../src/main/shield/startup';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { AppUpdater } from '../../src/main/update/app-updater';
import { findInstallation, readResult } from '../../src/main/update/install-config';
import { type BrowserCommand, type BrowserState } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FixtureServer } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';
import { fakePackage, makeReleaseKey, publishTo } from '../update/fixtures';

const ROOT = path.join(__dirname, '../../..');
const DATA = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-app-update-'))); app.setPath('userData', path.join(DATA, 'profile'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme(); app.on('window-all-closed', () => undefined);
const results: string[] = []; let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, ms = 30000): Promise<void> {
  const end = Date.now() + ms; while (Date.now() < end) { if (await predicate()) return; await delay(25); } throw new Error(`Timed out: ${stage}`);
}
const evaluate = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
function pass(name: string): void { results.push(name); console.log(`PASS [app-update] ${name}`); stage = `after ${name}`; }

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  // TEMP share with 0.1.0 (installed) and 0.1.1 (offered); both carry the restart helper.
  const key = makeReleaseKey(DATA); const share = path.join(DATA, 'share'); fs.mkdirSync(share);
  const helper = { 'resources/update-helper.ps1': fs.readFileSync(path.join(ROOT, 'scripts', 'update-helper.ps1'), 'utf8') };
  const installed = await fakePackage(path.join(DATA, 'p0'), '0.1.0', key.pem, helper);
  assert.equal(publishTo(share, installed, key).status, 0);
  assert.equal(publishTo(share, await fakePackage(path.join(DATA, 'p1'), '0.1.1', key.pem, { ...helper, 'resources/new.txt': 'abc' }), key).status, 0);
  const install = path.join(DATA, 'install'); fs.mkdirSync(install);
  fs.cpSync(installed, path.join(install, 'app-0.1.0'), { recursive: true });
  fs.mkdirSync(path.join(install, 'app-0.0.9')); fs.writeFileSync(path.join(install, 'app-0.0.9', 'VOID HORIZON.exe'), 'old');
  fs.symlinkSync(path.join(install, 'app-0.1.0'), path.join(install, 'current'), 'junction');
  fs.writeFileSync(path.join(install, 'install.json'), JSON.stringify({ schema: 1, share, checks: false }));
  const lookup = findInstallation(path.join(install, 'current', 'VOID HORIZON.exe'), '0.1.0', true);
  assert.ok(lookup.installed, JSON.stringify(lookup));

  const cacheDir = path.join(DATA, 'filters'); const startup = await initializeShield(ROOT, () => assert.fail('offline baseline required'), { cacheDir }); assert.ok(startup);
  const profile = createNormalProfile(startup.shield, 'persist:app-update-normal'); profile.pipeline.configureModes(startup.status, startup.strict);
  const created: { windows?: BrowserWindows } = {};
  const confirms: { message: string; detail: string; action: string }[] = []; let answer = false; let quits = 0;
  const spawned: { helper: string; args: string[] }[] = [];
  // BUG-156: stands in for a helper that reports it waits (or, with helperAnswers false, one that never starts).
  let helperAnswers = true;
  const fakeHelper = (script: string, args: string[]): void => {
    spawned.push({ helper: script, args });
    const at = args.indexOf('-Token');
    if (helperAnswers && at >= 0) fs.writeFileSync(path.join(DATA, 'install', 'update-helper-ready.json'), JSON.stringify({ schema: 1, token: args[at + 1], pid: 1 }));
  };
  const note = (name: string): { token?: string; version?: string; mode?: string } => JSON.parse(fs.readFileSync(path.join(DATA, 'install', name), 'utf8')) as { token?: string; version?: string; mode?: string };
  const updater = new AppUpdater({
    lookup, version: '0.1.0', electron: process.versions.electron, publicKeyPem: key.pem,
    workerPath: path.join(ROOT, 'out/src/main/update/share-worker.js'), onChange: () => created.windows?.refreshNormal(),
    confirm: (message, detail, action) => { confirms.push({ message, detail, action }); return Promise.resolve(answer); },
    audible: () => webContents.getAllWebContents().some((contents) => !contents.isDestroyed() && contents.isCurrentlyAudible()),
    privateWindows: () => created.windows?.privateWindows.length ?? 0,
    quit: () => { quits++; }, spawnHelper: fakeHelper,
    firstCheckMs: 400, intervalMs: 60 * 60 * 1000,
  });
  const windows = new BrowserWindows(ROOT, profile, startup.status, { appUpdater: updater }); created.windows = windows;
  const normal = await windows.revealNormal(); updater.start();
  const ui = normal.ui.webContents;
  const command = (c: BrowserCommand): Promise<BrowserState> => evaluate(ui, `window.horizon.command(${JSON.stringify(c)})`);
  const text = (id: string): Promise<string> => evaluate(ui, `document.getElementById(${JSON.stringify(id)}).textContent`);
  const shown = (id: string): Promise<boolean> => evaluate(ui, `!document.getElementById(${JSON.stringify(id)}).hidden`);
  const click = (id: string): Promise<void> => evaluate(ui, `document.getElementById(${JSON.stringify(id)}).click()`);
  try {
    assert.equal((JSON.parse(fs.readFileSync(path.join(install, 'update-started.json'), 'utf8')) as { version: string }).version, '0.1.0');
    await assert.rejects(command({ action: 'app-update-check' }), 'refused while the About panel is closed');
    await assert.rejects(evaluate(ui, "window.horizon.command({action:'app-update-checks',enabled:'yes'})"));
    await assert.rejects(evaluate(ui, "window.horizon.command({action:'app-update-restart',version:'9.9.9'})"));
    assert.equal(await text('about'), 'VOID HORIZON');
    pass('the start marker is written; update commands need the open About panel and exact shapes');

    await normal.tabs.navigate(normal.tabs.active!, `${fixture.origin('cdn')}/annoyance.html?t=app-update-media`);
    const media = normal.tabs.active!; await media.contents.executeJavaScript("document.querySelector('audio').play()", true); await wait(() => media.contents.isCurrentlyAudible());
    const marker = await evaluate<number>(media.contents, 'window.pageMarker'); const time = await evaluate<number>(media.contents, "document.querySelector('audio').currentTime");

    await click('about'); await wait(async () => await shown('about-panel'));
    assert.equal(await text('about-version'), `Version 0.1.0 · Electron ${process.versions.electron}`);
    assert.equal(await evaluate<string>(ui, "document.querySelector('#about-version > svg.electron-mark')?.getAttribute('aria-hidden') ?? 'missing'"), 'true');
    assert.equal(await text('about-share'), `Update share: ${share}`);
    assert.equal(await evaluate<boolean>(ui, "document.getElementById('about-checks').checked"), false);
    assert.equal(await shown('about-restart'), false);
    assert.equal(await text('about-rollback'), 'Use previous version (0.0.9)');
    assert.match(await text('about-status'), /Automatic checks are off/);
    pass('the brand label opens About with version, share, the off choice and the kept previous version');

    const blob = path.join(share, 'releases', '0.1.1', 'resources', 'new.txt');
    fs.writeFileSync(blob, 'ABC');
    await click('about-check');
    await wait(() => updater.state.status === 'failed');
    assert.match(updater.state.detail, /new\.txt does not match the signed release; the update was refused\. The installed version is unchanged\./);
    assert.equal(fs.existsSync(path.join(install, 'app-0.1.1')), false);
    assert.deepEqual(fs.readdirSync(install).filter((name) => name.startsWith('staging-')), []);
    await wait(async () => (await text('about-status')).includes('does not match the signed release'));
    fs.writeFileSync(blob, 'abc');
    pass('a tampered share file is refused with an honest sentence and nothing left on disk');

    await click('about-checks');
    await wait(() => updater.state.checks);
    assert.equal((JSON.parse(fs.readFileSync(path.join(install, 'install.json'), 'utf8')) as { checks: boolean }).checks, true);
    await wait(() => updater.state.status === 'ready');
    assert.equal(updater.state.pending, '0.1.1');
    assert.ok(fs.existsSync(path.join(install, 'app-0.1.1', 'resources', 'new.txt')));
    await wait(async () => await text('about') === 'VOID HORIZON · Update ready');
    assert.equal(await text('about-restart'), 'Restart to update to 0.1.1');
    assert.equal(updater.state.nextCheckAt, '');
    assert.doesNotMatch(await text('about-status'), /Next check/, 'no further check is promised while an update waits');
    assert.equal(await evaluate<number>(media.contents, 'window.pageMarker'), marker, 'the playing page never reloaded');
    assert.ok(media.contents.isCurrentlyAudible() && await evaluate<number>(media.contents, "document.querySelector('audio').currentTime") > time, 'audio kept playing');
    assert.equal(quits, 0);
    await captureArtifact(ui, path.join(ROOT, 'test-results/app-update-ready.png'));
    pass('turning checks on saves the choice; the automatic check downloads 0.1.1 while audio keeps playing; nothing restarts');

    const privateWindow = await windows.openPrivate();
    const privateState = await evaluate<BrowserState>(privateWindow.ui.webContents, "window.horizon.command({action:'about-panel',open:true})");
    assert.equal(privateState.appUpdate, null);
    await assert.rejects(evaluate(privateWindow.ui.webContents, "window.horizon.command({action:'app-update-check'})"));
    assert.match(await evaluate<string>(privateWindow.ui.webContents, "document.getElementById('about-version').textContent"), /managed in the normal window/);
    assert.equal(await evaluate<boolean>(privateWindow.ui.webContents, "document.querySelector('#about-version svg') === null"), true);

    answer = false;
    await click('about-rollback'); await wait(() => confirms.length === 1);
    assert.equal(confirms[0]!.message, 'Switch back to VOID HORIZON 0.0.9?');
    await click('about-restart'); await wait(() => confirms.length === 2);
    assert.equal(confirms[1]!.message, 'Restart VOID HORIZON to finish updating to 0.1.1?');
    assert.match(confirms[1]!.detail, /playing audio or video; restarting stops it/);
    assert.match(confirms[1]!.detail, /A private window is open; restarting closes it and discards private browsing data/);
    await delay(200);
    assert.equal(quits, 0); assert.equal(updater.state.status, 'ready'); assert.equal(spawned.length, 0);
    privateWindow.window.close(); await windows.privateClosed(privateWindow);
    pass('rollback and restart ask first (audio, private window); Not now changes nothing; private windows get no updater');

    answer = true;
    await click('about-restart'); await wait(() => quits === 1);
    assert.equal(updater.state.status, 'restarting');
    assert.equal(spawned.length, 1, 'BUG-156: the helper starts before the app quits');
    assert.equal(spawned[0]!.helper, path.join(install, 'app-0.1.1', 'resources', 'update-helper.ps1'));
    const token = spawned[0]!.args.at(-1)!; assert.match(token, /^[0-9a-f]{32}$/);
    assert.deepEqual(spawned[0]!.args, ['-InstallRoot', install, '-Version', '0.1.1', '-Mode', 'update', '-ParentPid', String(process.pid), '-Token', token]);
    assert.equal(fs.existsSync(path.join(install, 'update-go.json')), false, 'no go note before the app really quits');
    updater.willQuit(); updater.willQuit();
    assert.equal(spawned.length, 1, 'nothing else is started at quit');
    assert.deepEqual({ ...note('update-go.json'), at: undefined }, { schema: 1, token, version: '0.1.1', previous: '0.1.0', mode: 'update', at: undefined });
    pass('Restart starts the verified helper first, quits through the normal path once it reports, and confirms with a one-time go note (BUG-156)');

    // BUG-114: an owner-chosen rollback from 0.1.1 (kept on disk) and a failed start, in a fresh window.
    const writeResult = (outcome: string): void => fs.writeFileSync(path.join(install, 'update-result.json'),
      JSON.stringify({ schema: 1, outcome, version: '0.1.1', previous: '0.1.0', at: new Date().toISOString(), detail: '' }));
    writeResult('reverted');
    const failed = new AppUpdater({ lookup, version: '0.1.0', electron: '1.0.0', publicKeyPem: key.pem, workerPath: '', onChange: () => undefined,
      confirm: () => Promise.resolve(true), audible: () => false, privateWindows: () => 0, quit: () => assert.fail('never quits') });
    assert.equal(failed.state.returnTo, '');
    assert.match(failed.state.lastResult, /did not start/);
    await assert.rejects(failed.returnToNewer(), /No version to return to/);
    failed.dispose();
    writeResult('rolled-back');
    const backWindows: { windows?: BrowserWindows } = {};
    const back = new AppUpdater({
      lookup, version: '0.1.0', electron: process.versions.electron, publicKeyPem: key.pem,
      workerPath: path.join(ROOT, 'out/src/main/update/share-worker.js'), onChange: () => backWindows.windows?.refreshNormal(),
      confirm: (message, detail, action) => { confirms.push({ message, detail, action }); return Promise.resolve(answer); },
      audible: () => false, privateWindows: () => 0, quit: () => { quits++; }, spawnHelper: fakeHelper, helperReadyMs: 1500,
      firstCheckMs: 60 * 60 * 1000, intervalMs: 60 * 60 * 1000,
    });
    backWindows.windows = new BrowserWindows(ROOT, profile, startup.status, { appUpdater: back });
    const backShell = await backWindows.windows.revealNormal();
    try {
      const backUi = backShell.ui.webContents;
      const backText = (id: string): Promise<string> => evaluate(backUi, `document.getElementById(${JSON.stringify(id)}).textContent`);
      const backShown = (id: string): Promise<boolean> => evaluate(backUi, `!document.getElementById(${JSON.stringify(id)}).hidden`);
      const backClick = (id: string): Promise<void> => evaluate(backUi, `document.getElementById(${JSON.stringify(id)}).click()`);
      assert.equal(back.state.returnTo, '0.1.1');
      assert.match(back.state.lastResult, /Return to 0\.1\.1 goes back to it/);
      await back.check();
      assert.equal(back.state.status, 'current', 'an automatic or plain check never downloads the version the owner left');
      assert.match(back.state.detail, /you switched back from\. Automatic checks do not download it again; choose Return to 0\.1\.1/);
      await backClick('about'); await wait(async () => await backShown('about-panel'));
      await wait(async () => await backShown('about-return'));
      assert.equal(await backText('about-return'), 'Return to 0.1.1');
      answer = false; const asked = confirms.length;
      await backClick('about-return'); await wait(() => confirms.length === asked + 1);
      assert.equal(confirms[asked]!.message, 'Return to VOID HORIZON 0.1.1?');
      assert.match(confirms[asked]!.detail, /verifies every kept file before anything changes/);
      await delay(200); assert.equal(back.state.status, 'current'); assert.equal(back.state.returnTo, '0.1.1');
      const kept = path.join(install, 'app-0.1.1', 'resources', 'new.txt');
      // BUG-157: a kept folder changed on disk is never used; Return copies the release again and verifies it.
      fs.writeFileSync(kept, 'ABC'); answer = true;
      await backClick('about-return'); await wait(() => back.state.status === 'ready');
      assert.equal(fs.readFileSync(kept, 'utf8'), 'abc', 'the changed file was replaced by the verified release');
      assert.deepEqual(fs.readdirSync(install).filter((name) => name.startsWith('staging-')), []);
      assert.equal(back.state.pending, '0.1.1'); assert.equal(back.state.returnTo, '');
      await wait(async () => !await backShown('about-return') && await backText('about-restart') === 'Restart to update to 0.1.1');
      const quitsBefore: number = quits; const spawnedBefore: number = spawned.length;
      // BUG-156: a helper that never reports (as on the third PC) never closes the browser, and is told to stand down.
      helperAnswers = false;
      await backClick('about-restart'); await wait(() => spawned.length === spawnedBefore + 1);
      await wait(() => back.state.status === 'ready', 10_000);
      assert.equal(quits, quitsBefore, 'the browser stays open');
      assert.match(back.state.detail, /could not start its update helper, so nothing changed and it stays open/);
      await wait(async () => (await backText('about-status')).includes('could not start its update helper'));
      assert.equal(note('update-helper-cancel.json').token, spawned.at(-1)!.args.at(-1));
      helperAnswers = true;
      await backClick('about-restart'); await wait(() => quits === quitsBefore + 1);
      back.willQuit();
      assert.equal(spawned.length, spawnedBefore + 2);
      const backToken = spawned.at(-1)!.args.at(-1)!;
      assert.deepEqual(spawned.at(-1)!.args, ['-InstallRoot', install, '-Version', '0.1.1', '-Mode', 'update', '-ParentPid', String(process.pid), '-Token', backToken]);
      assert.equal(note('update-go.json').token, backToken);
      assert.equal(fs.existsSync(path.join(install, 'update-helper-cancel.json')), false, 'a new attempt clears the old cancel');
      pass('BUG-114: after an owner rollback, checks skip 0.1.1; Return asks, re-verifies the kept folder (BUG-157: re-copies a changed one) and restarts only on Restart');
    } finally { back.dispose(); if (!backShell.window.isDestroyed()) backShell.window.destroy(); }

    // BUG-116: the helper writes its result and removes old folders only after the version it
    // started reported its start, so that version must read both again.
    const helperResult = (root: string, outcome: string, version: string, previous: string): void => fs.writeFileSync(path.join(root, 'update-result.json'),
      JSON.stringify({ schema: 1, outcome, version, previous, at: new Date().toISOString(), detail: '' }));
    const fakeInstall = (name: string, versions: readonly string[]): ReturnType<typeof findInstallation> => {
      const root = path.join(DATA, name);
      for (const version of versions) {
        fs.mkdirSync(path.join(root, `app-${version}`, 'resources'), { recursive: true });
        fs.writeFileSync(path.join(root, `app-${version}`, 'VOID HORIZON.exe'), version);
        fs.writeFileSync(path.join(root, `app-${version}`, 'resources', 'update-helper.ps1'), '# test');
      }
      fs.symlinkSync(path.join(root, 'app-0.1.2'), path.join(root, 'current'), 'junction');
      fs.writeFileSync(path.join(root, 'install.json'), JSON.stringify({ schema: 1, share, checks: false }));
      return findInstallation(path.join(root, 'current', 'VOID HORIZON.exe'), '0.1.2', true);
    };
    let freshQuits = 0; let vanish = '';
    const freshUpdater = (lookup: ReturnType<typeof findInstallation>): AppUpdater => new AppUpdater({
      lookup, version: '0.1.2', electron: '1.0.0', publicKeyPem: key.pem, workerPath: '', onChange: () => undefined,
      confirm: () => { if (vanish) fs.rmSync(vanish, { recursive: true, force: true }); return Promise.resolve(true); },
      audible: () => false, privateWindows: () => 0, quit: () => { freshQuits++; }, spawnHelper: () => assert.fail('no helper'),
    });
    // The owner's PC on October 27: 0.1.0 active after a rollback from 0.1.1, then updated to 0.1.2.
    const updatedRoot = path.join(DATA, 'install-116-update');
    const updatedLookup = fakeInstall('install-116-update', ['0.1.0', '0.1.1', '0.1.2']);
    helperResult(updatedRoot, 'rolled-back', '0.1.1', '0.1.0');
    const afterUpdate = freshUpdater(updatedLookup);
    try {
      assert.equal(afterUpdate.state.previous, '0.1.1', 'before the helper reports, only the folders on disk are known');
      afterUpdate.start();
      helperResult(updatedRoot, 'updated', '0.1.2', '0.1.0');
      await wait(() => afterUpdate.state.previous === '0.1.0', 5000);
      assert.ok(fs.existsSync(path.join(updatedRoot, 'app-0.1.1')), 'the kept version is known before the helper finishes removing the others');
      assert.match(afterUpdate.state.lastResult, /^Updated to 0\.1\.2 on .+\. 0\.1\.0 is kept for Use previous version\.$/);
      fs.rmSync(path.join(updatedRoot, 'app-0.1.1'), { recursive: true });
      vanish = path.join(updatedRoot, 'app-0.1.0');
      await afterUpdate.rollback();
      assert.equal(freshQuits, 0, 'a version that vanished during the question never closes the browser');
      assert.equal(afterUpdate.state.detail, 'Version 0.1.0 is no longer kept on this PC, so nothing changed.');
      assert.equal(afterUpdate.state.previous, '');
      await assert.rejects(afterUpdate.rollback(), /No previous version is available/);
    } finally { afterUpdate.dispose(); }
    // A rollback 0.1.3 -> 0.1.2: the started 0.1.2 first sees the update result, then the rollback.
    const rolledRoot = path.join(DATA, 'install-116-rollback');
    const rolledLookup = fakeInstall('install-116-rollback', ['0.1.2', '0.1.3']);
    helperResult(rolledRoot, 'updated', '0.1.3', '0.1.2');
    const afterRollback = freshUpdater(rolledLookup);
    try {
      assert.equal(afterRollback.state.returnTo, '');
      afterRollback.start();
      helperResult(rolledRoot, 'rolled-back', '0.1.3', '0.1.2');
      await wait(() => afterRollback.state.returnTo === '0.1.3', 5000);
      assert.match(afterRollback.state.lastResult, /^You switched back from 0\.1\.3 to 0\.1\.2 on .+Return to 0\.1\.3 goes back to it\.$/);
      assert.equal(afterRollback.state.previous, '');
    } finally { afterRollback.dispose(); }
    pass('BUG-116: once the waiting helper reports, About shows the kept previous version, the update line and Return; a vanished version never closes the browser');

    // BUG-156: a go note no helper took (it stopped as the app closed) becomes a failed restart in About; a fresh one waits.
    const unfinishedRoot = path.join(DATA, 'install-156');
    const unfinishedLookup = fakeInstall('install-156', ['0.1.1', '0.1.2']);
    const goNote = (age: number): void => fs.writeFileSync(path.join(unfinishedRoot, 'update-go.json'),
      JSON.stringify({ schema: 1, token: 'cd'.repeat(16), at: new Date(Date.now() - age).toISOString(), version: '0.1.3', previous: '0.1.2', mode: 'update' }));
    goNote(0);
    const fresh = freshUpdater(unfinishedLookup);
    try { fresh.start(); assert.equal(fresh.state.lastResult, ''); assert.ok(fs.existsSync(path.join(unfinishedRoot, 'update-go.json')), 'a helper may still take a fresh note'); } finally { fresh.dispose(); }
    goNote(60_000);
    const later = freshUpdater(unfinishedLookup);
    try {
      later.start();
      assert.match(later.state.lastResult, /^The last restart on .+ could not finish: The update helper stopped when VOID HORIZON closed, so nothing was changed\./);
      assert.equal(fs.existsSync(path.join(unfinishedRoot, 'update-go.json')), false);
      assert.equal(readResult(unfinishedRoot)?.outcome, 'failed'); assert.equal(readResult(unfinishedRoot)?.version, '0.1.3');
    } finally { later.dispose(); }
    pass('BUG-156: a restart whose helper stopped as the browser closed is reported at the next start, never silent');

    const plain = new AppUpdater({ lookup: findInstallation(process.execPath, '0.1.0', false), version: '0.1.0', electron: '1.0.0', publicKeyPem: key.pem, workerPath: '', onChange: () => undefined,
      confirm: () => Promise.resolve(false), audible: () => false, privateWindows: () => 0, quit: () => assert.fail('never quits') });
    assert.equal(plain.state.status, 'unavailable'); assert.match(plain.state.detail, /not installed from an update share/);
    await plain.check(); assert.equal(plain.state.status, 'unavailable');
    const keyless = new AppUpdater({ lookup, version: '0.1.0', electron: '1.0.0', publicKeyPem: null, workerPath: '', onChange: () => undefined,
      confirm: () => Promise.resolve(false), audible: () => false, privateWindows: () => 0, quit: () => assert.fail('never quits') });
    assert.match(keyless.state.detail, /no release key, so it cannot verify updates/);
    plain.dispose(); keyless.dispose();
    pass('a source run or a build without a release key never checks and says why');
    console.log(`App update summary: ${results.length} PASS`);
  } finally {
    updater.dispose();
    for (const shell of [normal]) if (!shell.window.isDestroyed()) shell.window.destroy();
    await fixture.stop();
  }
}

void run().then(() => 0, (error: unknown) => { console.error('FAIL [app-update]', stage, error); return 1; }).then((code) => {
  // Clean up before app.exit(), which ends the process at once.
  try { fs.rmSync(DATA, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (error: unknown) { console.error('Cleanup failed', DATA, error); }
  app.exit(code);
});
