/** Native folder controls and export with stubbed native dialog answers; isolated files only. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, type SaveDialogReturnValue, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { BookmarkStore, BOOKMARKS_FILE } from '../../src/main/bookmarks';
import { HistoryStore } from '../../src/main/history';
import { parseBookmarkHtml } from '../../src/main/bookmark-html';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState } from '../../src/shared/browser';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';
import { captureArtifact } from '../capture';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-folders-'));
app.setPath('userData', path.join(temporary, 'profile'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await check()) return; await delay(30); }
  throw new Error('Bookmark folder condition timed out');
}
const js = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
let passed = 0;
const pass = (label: string): void => { passed++; console.log(`PASS [bookmark-folders] ${label}`); };

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const profile = createNormalProfile(shield, 'persist:bookmark-folders');
  const status = { state: 'active' as const, lists: [], detail: '' };
  const directory = path.join(temporary, 'library');
  const library = { bookmarks: BookmarkStore.open(directory), history: HistoryStore.open(directory) };
  library.bookmarks.toggle('https://example.com/?a=1&b=2', '<img src=x onerror="oops"> & café');
  const shell = new BrowserShell(ROOT, profile, status, undefined, undefined, library);
  const privateProfile = createPrivateProfile(shield);
  const privateShell = new BrowserShell(ROOT, privateProfile, status);
  const original = dialog.showSaveDialog.bind(dialog);
  let answer: SaveDialogReturnValue = { canceled: true, filePath: '' };
  let pending: ((value: SaveDialogReturnValue) => void) | undefined;
  let hold = false;
  dialog.showSaveDialog = async (owner) => {
    assert.equal(owner, shell.window);
    return hold ? new Promise(resolve => { pending = resolve; }) : answer;
  };
  const command = (payload: BrowserCommand): Promise<BrowserState> => js(shell.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
  const click = async (id: string): Promise<void> => { await js(shell.ui.webContents, `document.getElementById(${JSON.stringify(id)}).click()`); };
  try {
    await shell.open(`${fixture.origin('site')}/media.html?t=folder-music`);
    const music = shell.tabs.active!; await wait(() => !music.contents.isLoading());
    await music.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => music.contents.isCurrentlyAudible());
    const time = await js<number>(music.contents, "document.querySelector('audio').currentTime");
    await command({ action: 'bookmarks-panel', open: true });
    await js(shell.ui.webContents, "document.getElementById('bookmark-folder-name').value='Reading <work>'");
    await click('bookmark-folder-create');
    await wait(() => library.bookmarks.listFolders().length === 1);
    const folder = library.bookmarks.listFolders()[0]!; const bookmark = library.bookmarks.list()[0]!;
    await wait(async () => await js<boolean>(shell.ui.webContents, `!!document.querySelector('#bookmark-list select option[value="${folder.id}"]')`));
    await js(shell.ui.webContents, `{const select=document.querySelector('#bookmark-list select');select.value='${folder.id}';select.dispatchEvent(new Event('change'));}`);
    await wait(() => library.bookmarks.list()[0]!.folderId === folder.id);
    assert.equal(BookmarkStore.open(directory).list()[0]!.folderId, folder.id);
    assert.equal(await js(shell.ui.webContents, "document.querySelector('#bookmark-list img')"), null);
    pass('native create/move controls save folders and hostile labels remain inert');

    await js(shell.ui.webContents, `{const select=document.getElementById('bookmark-folder-filter');select.value='${folder.id}';select.dispatchEvent(new Event('change'));document.getElementById('bookmark-folder-name').value='Renamed & safe';}`);
    await click('bookmark-folder-rename');
    await wait(() => library.bookmarks.listFolders()[0]!.name === 'Renamed & safe');
    assert.equal(library.bookmarks.find(bookmark.id)?.folderId, folder.id);
    await wait(async () => await js<boolean>(shell.ui.webContents, `document.querySelector('#bookmark-list select').value === '${folder.id}' && [...document.getElementById('bookmark-folder-filter').options].some(o => o.textContent === 'Renamed & safe')`));
    await delay(100);
    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/bookmark-folders.png'));
    pass('folder filter and rename preserve membership after reopening the store');

    const ui = shell.ui.webContents;
    const note = (): Promise<string> => js<string>(ui, "document.getElementById('bookmark-folder-note').textContent");
    const nameField = (): Promise<string> => js<string>(ui, "document.getElementById('bookmark-folder-name').value");
    assert.equal(await js(ui, "document.getElementById('bookmark-folder-name').maxLength"), 80);
    await js(ui, "document.getElementById('bookmark-folder-name').value='renamed & SAFE'"); await click('bookmark-folder-create');
    await wait(async () => (await note()).includes('A folder already has this name'));
    assert.equal(library.bookmarks.listFolders().length, 1); assert.equal(await nameField(), 'renamed & SAFE', 'a refused name stays for correction');
    await js(ui, "document.getElementById('bookmark-folder-name').value='   '"); await click('bookmark-folder-rename');
    await wait(async () => (await note()).includes('1 to 80 characters'));
    assert.equal(library.bookmarks.listFolders()[0]!.name, 'Renamed & safe');
    await js(ui, "document.getElementById('bookmark-folder-name').value='Second'"); await click('bookmark-folder-create');
    await wait(async () => library.bookmarks.listFolders().length === 2 && await note() === '' && await nameField() === '');
    await command({ action: 'bookmark-folder-remove', id: library.bookmarks.listFolders().find(f => f.name === 'Second')!.id });
    await wait(() => library.bookmarks.listFolders().length === 1);
    pass('BUG-124: refused folder names explain why in the panel and stay for correction; success clears both');

    const output = path.join(temporary, 'export.html');
    answer = { canceled: false, filePath: output };
    await click('bookmark-export');
    await wait(() => shell.state().library.bookmarkExport?.busy === false && fs.existsSync(output));
    const exported = fs.readFileSync(output);
    assert.equal(parseBookmarkHtml(exported).entries[0]!.url, bookmark.url);
    assert.ok(exported.toString('utf8').includes('<H3>Renamed &amp; safe</H3>'));
    assert.ok(!exported.toString('utf8').includes('<img'));
    assert.ok(fs.readFileSync(`${output}:Zone.Identifier`, 'utf8').includes('ZoneId=3'));
    const saved = fs.readFileSync(path.join(directory, BOOKMARKS_FILE));
    answer = { canceled: true, filePath: '' }; await click('bookmark-export');
    await wait(() => shell.state().library.bookmarkExport?.busy === false);
    assert.deepEqual(fs.readFileSync(output), exported); assert.deepEqual(fs.readFileSync(path.join(directory, BOOKMARKS_FILE)), saved);
    pass('chosen HTML export preserves folder structure, round-trips links, marks Internet origin; cancel leaves files unchanged');

    await click('bookmark-folder-remove');
    await wait(() => library.bookmarks.listFolders().length === 0);
    assert.equal(library.bookmarks.size, 1); assert.equal(library.bookmarks.list()[0]!.folderId, undefined);
    assert.equal(music.contents.isCurrentlyAudible(), true);
    assert.ok(await js<number>(music.contents, "document.querySelector('audio').currentTime") > time);
    await privateShell.open();
    await assert.rejects(privateShell.command({ action: 'bookmark-folder-create', name: 'Private' }));
    await assert.rejects(privateShell.command({ action: 'bookmark-export' }));
    pass('deleting a folder keeps its bookmarks; private controls refuse access and background audio continues');

    hold = true; await command({ action: 'bookmark-export' }); await wait(() => pending !== undefined);
    const late = path.join(temporary, 'late.html'); shell.window.destroy();
    pending!({ canceled: false, filePath: late }); await delay(100);
    assert.equal(fs.existsSync(late), false);
    pass('a late export dialog answer after window close writes nothing');
  } finally {
    dialog.showSaveDialog = original;
    const contents = [shell, privateShell].flatMap(s => [s.ui.webContents, ...s.tabs.all.map(t => t.contents)]);
    if (!shell.window.isDestroyed()) shell.window.destroy(); privateShell.window.destroy();
    await wait(() => contents.every(c => !c || c.isDestroyed()));
    await disposePrivateProfile(privateProfile); await fixture.stop();
  }
}
const timeout = setTimeout(() => { console.error('Bookmark folder suite timed out'); app.exit(1); }, 60000);
void run().then(() => { clearTimeout(timeout); console.log(`Bookmark folder summary: ${passed} PASS`); app.exit(0); })
  .catch((error: unknown) => { console.error(error); app.exit(1); });
