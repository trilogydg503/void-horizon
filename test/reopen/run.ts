/** Native reopen lifecycle in disposable normal/private profiles; no OS clipboard. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState } from '../../src/shared/browser';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { disableNativeOcclusionForTests, emulateFocusedPageForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-reopen-')));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await check()) return; await delay(30); }
  throw new Error('Reopen condition timed out');
}
const js = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
let passed = 0;
const pass = (label: string): void => { passed++; console.log(`PASS [reopen] ${label}`); };

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const profile = createNormalProfile(shield, 'persist:reopen');
  const status = { state: 'active' as const, lists: [], detail: '' };
  const shell = new BrowserShell(ROOT, profile, status);
  const privateProfile = createPrivateProfile(shield);
  const privateShell = new BrowserShell(ROOT, privateProfile, status);
  const original = dialog.showMessageBoxSync.bind(dialog);
  const command = (payload: BrowserCommand): Promise<BrowserState> => js(shell.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
  try {
    await shell.open(`${fixture.origin('site')}/media.html?t=reopen-music`);
    const music = shell.tabs.active!;
    await wait(() => !music.contents.isLoading());
    await music.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => music.contents.isCurrentlyAudible());
    const before = await js<number>(music.contents, "document.querySelector('audio').currentTime");
    const target = `${fixture.origin('site')}/basic.html?t=reopened`;
    const closing = shell.tabs.createTab(profile); await shell.tabs.navigate(closing, target);
    // One pending close: duplicate commands must not enqueue duplicates.
    await Promise.all([command({ action: 'close', id: closing.id }), command({ action: 'close', id: closing.id })]);
    assert.equal(shell.state().canReopenClosed, true);
    await command({ action: 'reopen-closed-tab' });
    await wait(() => shell.tabs.active!.contents.getURL() === target && !shell.tabs.active!.contents.isLoading());
    assert.equal(shell.state().canReopenClosed, false);
    assert.notEqual(shell.tabs.active!.id, closing.id);
    assert.equal(fixture.seen('reopened', 'ads').length + fixture.seen('reopened', 'tracker').length, 0);
    assert.equal(await js(shell.tabs.active!.contents, "getComputedStyle(document.getElementById('ad-banner')).display"), 'none');
    pass('successful close reopens once at the exact address with first-request blocking and cosmetics');

    await shell.tabs.navigate(shell.tabs.active!, `${fixture.origin('site')}/media.html?t=reopen-form`);
    const form = shell.tabs.active!;
    await form.contents.executeJavaScript("window.addEventListener('beforeunload', e => { e.preventDefault(); e.returnValue=''; }); document.body.click()", true);
    dialog.showMessageBoxSync = () => 0;
    await command({ action: 'close', id: form.id });
    assert.equal(form.contents.isDestroyed(), false); assert.equal(shell.state().canReopenClosed, false);
    dialog.showMessageBoxSync = () => 1;
    await command({ action: 'close', id: form.id });
    assert.equal(shell.state().canReopenClosed, true);
    await command({ action: 'about-panel', open: true });
    await wait(async () => !await js<boolean>(shell.ui.webContents, "document.getElementById('reopen-closed-tab').disabled"));
    await js(shell.ui.webContents, "document.getElementById('reopen-closed-tab').click()");
    await wait(() => shell.tabs.active!.contents.getURL().includes('reopen-form') && !shell.tabs.active!.contents.isLoading());
    assert.equal(await js(shell.tabs.active!.contents, "document.querySelector('audio').paused"), true);
    pass('Stay creates no entry; Leave and menu reopen without starting media');

    const reopened = shell.tabs.active!;
    await command({ action: 'close', id: reopened.id });
    await emulateFocusedPageForTests(shell.ui.webContents);
    shell.ui.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'T', modifiers: ['control', 'shift'] });
    shell.ui.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'T', modifiers: ['control', 'shift'] });
    await wait(() => !shell.state().canReopenClosed && shell.tabs.active!.contents.getURL().includes('reopen-form'));
    assert.equal(music.contents.isCurrentlyAudible(), true);
    assert.ok(await js<number>(music.contents, "document.querySelector('audio').currentTime") > before);
    pass('Ctrl+Shift+T reopens while user-started background audio continues');

    await privateShell.open(target);
    await wait(() => !privateShell.tabs.active!.contents.isLoading());
    await privateShell.command({ action: 'close', id: privateShell.tabs.active!.id });
    assert.equal(privateShell.state().canReopenClosed, false);
    const count = privateShell.tabs.all.length;
    await privateShell.command({ action: 'reopen-closed-tab' });
    assert.equal(privateShell.tabs.all.length, count);
    pass('private tabs never enter the recently closed list');
  } finally {
    dialog.showMessageBoxSync = original;
    const contents = [shell, privateShell].flatMap(s => [s.ui.webContents, ...s.tabs.all.map(t => t.contents)]);
    shell.window.destroy(); privateShell.window.destroy();
    await wait(() => contents.every(c => c.isDestroyed()));
    await disposePrivateProfile(privateProfile); await fixture.stop();
  }
}
const timeout = setTimeout(() => { console.error('Reopen suite timed out'); app.exit(1); }, 60000);
void run().then(() => { clearTimeout(timeout); console.log(`Reopen summary: ${passed} PASS`); app.exit(0); })
  .catch((error: unknown) => { console.error(error); app.exit(1); });
