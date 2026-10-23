/** BUG-041 attribution control: separate loss of activation from geometry/focus loss. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab } from '../../src/main/tabs';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { disableNativeOcclusionForTests, emulateFocusedPageForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-focus-gate-')));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await check()) return; await delay(40); }
  throw new Error('Focus attribution control timed out');
}
interface Focus { id: string; outline: string; top: number; bottom: number; hasFocus: boolean; visible: boolean }
async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const shell = new BrowserShell(ROOT, createNormalProfile(HorizonShield.fromLists([]), 'persist:focus-gate'), { state: 'active', lists: [], detail: '' });
  const other = new BrowserWindow({ width: 320, height: 200, show: false, title: 'Disposable focus activation control' });
  const ui = shell.ui.webContents;
  const read = (): Promise<Focus> => ui.executeJavaScript(`(() => {
    const e=document.activeElement,r=e.getBoundingClientRect();
    return {id:e.id,outline:getComputedStyle(e).outlineStyle,top:r.top,bottom:r.bottom,hasFocus:document.hasFocus(),visible:e.matches(':focus-visible')};
  })()`) as Promise<Focus>;
  try {
    await shell.open(); shell.window.show(); shell.window.focus(); ui.focus();
    await wait(() => shell.window.isFocused());
    await ui.executeJavaScript("window.horizon.command({action:'shield-panel',open:true})");
    await wait(async () => await ui.executeJavaScript("!document.getElementById('shield-panel').hidden") as boolean);
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Tab' });
    ui.sendInputEvent({ type: 'keyUp', keyCode: 'Tab' });
    await delay(80); // Let Chromium's native key default finish before selecting the control.
    await ui.executeJavaScript("document.getElementById('shield-close').focus()");
    await wait(async () => { const state = await read(); return state.id === 'shield-close' && state.outline !== 'none'; });
    const active = await read();
    other.show(); other.focus(); await wait(() => !shell.window.isFocused());
    await wait(async () => (await read()).outline === 'none');
    const inactive = await read();
    assert.equal(active.id, 'shield-close'); assert.equal(inactive.id, active.id);
    assert.equal(inactive.top, active.top); assert.equal(inactive.bottom, active.bottom);
    assert.equal(inactive.hasFocus, false); assert.equal(inactive.outline, 'none');
    await emulateFocusedPageForTests(ui);
    await wait(async () => (await read()).outline !== 'none');
    const emulated = await read();
    assert.equal(shell.window.isFocused(), false);
    assert.equal(emulated.id, active.id); assert.equal(emulated.top, active.top); assert.equal(emulated.bottom, active.bottom);
    assert.equal(emulated.hasFocus, true); assert.equal(emulated.visible, true);
    assert.equal(shell.tabs.active!.contents.isFocused(), false);
    fs.writeFileSync(path.join(ROOT, 'test-results/open-bugs-focus.json'), JSON.stringify({ active, inactive, emulated,
      runtime: process.versions, limit: 'Proves this failure mechanism; the original historical failure had no activation trace.' }, null, 2));
    console.log('Focus attribution summary: 1 PASS');
  } finally { other.destroy(); if (!shell.window.isDestroyed()) shell.window.destroy(); }
}
const timer = setTimeout(() => { console.error('Focus gate watchdog'); app.exit(1); }, 45000);
void run().then(() => { clearTimeout(timer); app.exit(0); }).catch((error: unknown) => { console.error(error); clearTimeout(timer); app.exit(1); });
