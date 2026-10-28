/** 0.1.6 feature acceptance against real ASAR modules and native Chromium. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { app, dialog, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { BookmarkStore, BOOKMARKS_BACKUP, BOOKMARKS_FILE } from '../../src/main/bookmarks';
import { HistoryStore } from '../../src/main/history';
import { parseBookmarkHtml } from '../../src/main/bookmark-html';
import { DownloadHistoryStore, DOWNLOAD_HISTORY_FILE } from '../../src/main/download-history';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import type { BrowserCommand, BrowserState } from '../../src/shared/browser';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { listenLoopback } from '../fixtures/loopback';
import { emulateFocusedPageForTests } from '../harness';

const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const until = Date.now() + 15000;
  while (Date.now() < until) { if (await check()) return; await delay(30); }
  throw new Error('Packaged daily-feature condition timed out');
}
const js = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
async function close(shell: BrowserShell): Promise<void> {
  if (shell.window.isDestroyed()) return;
  const contents = [shell.ui.webContents, ...shell.tabs.all.map(t => t.contents)];
  shell.window.destroy(); await wait(() => contents.every(c => c.isDestroyed()));
}

export async function dailyFeatureChecks(root: string, data: string, fixture: FixtureServer, pass: (label: string) => void): Promise<void> {
  assert.equal(app.isPackaged, true); assert.ok(root.includes('app.asar'));
  const directory = path.join(data, 'daily-features');
  const library = { bookmarks: BookmarkStore.open(directory), history: HistoryStore.open(directory) };
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const profile = createNormalProfile(shield, 'persist:packaged-daily-features');
  profile.downloads.setHistory(DownloadHistoryStore.open(directory));
  const status = { state: 'active' as const, lists: [], detail: '' };
  const shell = new BrowserShell(root, profile, status, undefined, undefined, library);
  const privateProfile = createPrivateProfile(shield);
  const privateShell = new BrowserShell(root, privateProfile, status);
  let restoredShell: BrowserShell | undefined;
  const command = (payload: BrowserCommand): Promise<BrowserState> => js(shell.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
  const originalSave = dialog.showSaveDialog.bind(dialog);
  const body = Buffer.alloc(2 * 1024 * 1024, 81);
  let requests = 0;
  const server = http.createServer((_request, response) => {
    requests++;
    response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="packaged-resume.bin"',
      'content-length': body.length, 'accept-ranges': 'bytes', etag: '"vh-packaged-1"', 'last-modified': 'Wed, 21 Oct 2026 07:28:00 GMT' });
    let offset = 0;
    const timer = setInterval(() => {
      if (response.destroyed) return;
      const end = Math.min(body.length, offset + 32768); response.write(body.subarray(offset, end)); offset = end;
      if (offset === body.length) { clearInterval(timer); response.end(); }
    }, 30);
    response.on('close', () => clearInterval(timer));
  });
  await listenLoopback(server);
  try {
    await shell.open(`${fixture.origin('site')}/media.html?t=packaged-daily-music`);
    const music = shell.tabs.active!; await wait(() => !music.contents.isLoading());
    await music.contents.executeJavaScript("window.ticks=0;document.querySelector('audio').addEventListener('timeupdate',()=>window.ticks++);document.querySelector('audio').play()", true);
    await wait(() => music.contents.isCurrentlyAudible());
    const ticks = await js<number>(music.contents, 'window.ticks');
    const target = `${fixture.origin('site')}/basic.html?t=packaged-reopened`;
    const closing = shell.tabs.createTab(profile); await shell.tabs.navigate(closing, target);
    await command({ action: 'close', id: closing.id });
    await emulateFocusedPageForTests(shell.ui.webContents);
    shell.ui.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'T', modifiers: ['control', 'shift'] });
    shell.ui.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'T', modifiers: ['control', 'shift'] });
    await wait(() => shell.tabs.active!.id !== closing.id && shell.tabs.active!.contents.getURL() === target && !shell.tabs.active!.contents.isLoading());
    assert.equal(shell.state().canReopenClosed, false);
    assert.equal(fixture.seen('packaged-reopened', 'ads').length + fixture.seen('packaged-reopened', 'tracker').length, 0);
    assert.equal(await js(shell.tabs.active!.contents, "getComputedStyle(document.getElementById('ad-banner')).display"), 'none');
    await command({ action: 'close', id: shell.tabs.active!.id }); await command({ action: 'about-panel', open: true });
    await wait(() => js<boolean>(shell.ui.webContents, "!document.getElementById('reopen-closed-tab').disabled"));
    await js(shell.ui.webContents, "document.getElementById('reopen-closed-tab').click()");
    await wait(() => shell.tabs.active!.contents.getURL() === target && !shell.tabs.active!.contents.isLoading());
    pass('ASAR Ctrl+Shift+T and menu reopen a protected normal tab at its address; no duplicate entry or background-audio restart');

    const historyUrl = `${fixture.origin('cdn')}/basic.html?t=packaged-history`;
    library.history.record(99999, historyUrl, 'History only'); library.history.flush();
    const savedHistory = fs.readFileSync(path.join(directory, 'history.json')); const seen = fixture.observed.length;
    const typeAddress = (text: string): Promise<unknown> => js(shell.ui.webContents,
      `{const a=document.getElementById('address');a.focus();a.value=${JSON.stringify(text)};a.setSelectionRange(${text.length},${text.length});a.dispatchEvent(new InputEvent('input',{inputType:'insertText'}));}`);
    // BUG-123: a hostname completes to the site only; a typed path completes the exact visited URL.
    const cdnSite = fixture.origin('cdn').slice(7);
    await typeAddress('cdn.local');
    await wait(() => js<boolean>(shell.ui.webContents, `document.getElementById('address').value === ${JSON.stringify(cdnSite)}`));
    await typeAddress(`${cdnSite}/b`);
    await wait(() => js<boolean>(shell.ui.webContents, `document.getElementById('address').value === ${JSON.stringify(historyUrl.slice(7))}`));
    assert.equal(fixture.observed.length, seen); assert.deepEqual(fs.readFileSync(path.join(directory, 'history.json')), savedHistory);
    await js(shell.ui.webContents, "document.getElementById('navigation').requestSubmit()");
    await wait(() => shell.tabs.active!.contents.getURL() === historyUrl && !shell.tabs.active!.contents.isLoading());
    await command({ action: 'history-clear' }); assert.equal(await js(shell.ui.webContents, "window.horizon.completeAddress('cdn.local')"), null);
    pass('ASAR history completion offers the site from a hostname and the exact URL once a path is typed; no requests/writes while typing; clears immediately');

    library.bookmarks.toggle(historyUrl, '<script>Hostile & café</script>');
    const beforeFolder = fs.readFileSync(path.join(directory, BOOKMARKS_FILE));
    await command({ action: 'bookmarks-panel', open: true });
    await js(shell.ui.webContents, "document.getElementById('bookmark-folder-name').value='Reading <folder>';document.getElementById('bookmark-folder-create').click()");
    await wait(() => library.bookmarks.listFolders().length === 1);
    const folder = library.bookmarks.listFolders()[0]!;
    assert.deepEqual(fs.readFileSync(path.join(directory, BOOKMARKS_BACKUP)), beforeFolder);
    const bookmark = library.bookmarks.list()[0]!;
    await command({ action: 'bookmark-move', id: bookmark.id, folderId: folder.id });
    await command({ action: 'bookmark-folder-rename', id: folder.id, name: 'Reading & safe' });
    assert.equal(BookmarkStore.open(directory).list()[0]!.folderId, folder.id);
    const output = path.join(data, 'packaged-bookmarks.html');
    dialog.showSaveDialog = owner => { assert.equal(owner, shell.window); return Promise.resolve({ canceled: false, filePath: output }); };
    await command({ action: 'bookmark-export' }); await wait(() => !shell.state().library.bookmarkExport!.busy);
    const html = fs.readFileSync(output);
    assert.ok(html.toString('utf8').includes('<H3>Reading &amp; safe</H3>')); assert.ok(!html.toString('utf8').includes('<script>'));
    assert.equal(parseBookmarkHtml(html).entries[0]!.url, historyUrl);
    assert.match(fs.readFileSync(output + ':Zone.Identifier', 'utf8'), /ZoneId=3/);
    dialog.showSaveDialog = () => Promise.resolve({ canceled: true, filePath: '' });
    await command({ action: 'bookmark-export' }); await wait(() => !shell.state().library.bookmarkExport!.busy);
    assert.deepEqual(fs.readFileSync(output), html);
    await command({ action: 'bookmark-folder-remove', id: folder.id }); assert.equal(library.bookmarks.size, 1);
    assert.equal(library.bookmarks.list()[0]!.folderId, undefined);
    pass('ASAR folder migration keeps the original backup; move/rename/export round-trip escaped HTML; cancel and folder deletion keep data');

    const tab = shell.tabs.active!; const port = (server.address() as AddressInfo).port;
    await command({ action: 'downloads-panel', open: true }); tab.contents.downloadURL(`http://127.0.0.1:${port}/slow.bin?token=not-saved`);
    const latest = (): BrowserState['downloads'][number] => shell.state().downloads.at(-1)!;
    await wait(() => latest()?.received > 65536); const id = latest().id;
    await command({ action: 'download-pause', id }); await wait(() => latest().status === 'paused'); await delay(150);
    const bytes = latest().received; await delay(150); assert.equal(latest().received, bytes);
    await wait(() => js<boolean>(shell.ui.webContents, `document.querySelector('[data-id="${id}"] [data-action="download-resume"]')?.hidden === false`));
    await js(shell.ui.webContents, `document.querySelector('[data-id="${id}"] [data-action="download-resume"]').click()`);
    await wait(() => latest().status === 'completed');
    const downloaded = latest().path; assert.deepEqual(fs.readFileSync(downloaded), body);
    assert.match(fs.readFileSync(downloaded + ':Zone.Identifier', 'utf8'), /ZoneId=3/);
    profile.downloads.flushHistory(); assert.doesNotMatch(fs.readFileSync(path.join(directory, DOWNLOAD_HISTORY_FILE), 'utf8'), /not-saved|token=/);
    assert.equal(music.contents.isCurrentlyAudible(), true); assert.ok(await js<number>(music.contents, 'window.ticks') > ticks);
    pass('ASAR Pause/Resume stops byte progress then completes exact bytes with Internet marking, redacted persistence and advancing audio');

    const requestCount = requests;
    await close(shell);
    const restoredProfile = createNormalProfile(shield, 'persist:packaged-daily-history-reopen');
    restoredProfile.downloads.setHistory(DownloadHistoryStore.open(directory));
    restoredShell = new BrowserShell(root, restoredProfile, status); await restoredShell.open();
    assert.equal(restoredShell.state().downloads.length, 1);
    assert.equal(restoredShell.state().downloads[0]!.fromHistory, true);
    assert.equal(restoredShell.state().downloads[0]!.active, false);
    await assert.rejects(restoredShell.command({ action: 'download-resume', id: restoredShell.state().downloads[0]!.id }));
    await restoredShell.command({ action: 'downloads-panel', open: true }); await restoredShell.command({ action: 'download-clear-finished' });
    assert.deepEqual(fs.readFileSync(downloaded), body); assert.deepEqual(DownloadHistoryStore.open(directory).list(), []);
    assert.equal(requests, requestCount);
    pass('ASAR saved history reopens as inert records with no request/resume; clearing metadata retains file bytes');

    const saved = fs.readFileSync(path.join(directory, DOWNLOAD_HISTORY_FILE));
    await privateShell.open(target); await wait(() => !privateShell.tabs.active!.contents.isLoading());
    await privateShell.command({ action: 'close', id: privateShell.tabs.active!.id });
    assert.equal(privateShell.state().canReopenClosed, false);
    assert.equal(await js(privateShell.ui.webContents, "window.horizon.completeAddress('cdn.local')"), null);
    await assert.rejects(privateShell.command({ action: 'bookmark-export' }));
    assert.throws(() => privateProfile.downloads.setHistory(DownloadHistoryStore.open(directory)));
    assert.deepEqual(fs.readFileSync(path.join(directory, DOWNLOAD_HISTORY_FILE)), saved);
    pass('ASAR private windows exclude reopen/history/bookmark export and cannot attach persistent download history');
  } finally {
    dialog.showSaveDialog = originalSave;
    if (restoredShell) await close(restoredShell);
    await close(shell); await close(privateShell); await disposePrivateProfile(privateProfile);
    await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); });
  }
}
