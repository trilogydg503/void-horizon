/** Real production menu/dispatch probe; native clipboard methods are replaced before windows. */
import assert from 'node:assert/strict';
import console from 'node:console';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { createRequire } from 'node:module';
import { setTimeout, clearTimeout } from 'node:timers';
const require = createRequire(import.meta.url);
const { app, Menu } = require('electron');
const { BrowserShell } = require('../out/src/main/browser-shell.js');
const { applyAppHardening } = require('../out/src/main/hardening.js');
const { createNormalProfile } = require('../out/src/main/profiles.js');
const { HorizonShield } = require('../out/src/main/shield/shield.js');
const { installCosmeticIpc } = require('../out/src/main/shield/cosmetics.js');
const { isWebsiteTab } = require('../out/src/main/tabs.js');
const { registerUiScheme } = require('../out/src/main/ui-protocol.js');
const { listenLoopback } = require('../out/test/fixtures/loopback.js');
const { disableNativeOcclusionForTests, emulateFocusedPageForTests } = require('../out/test/harness.js');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-native-edit-menu-')));
app.setPath('downloads', app.getPath('userData'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const dispatched = []; const menus = []; const lifecycle = [];
app.on('web-contents-created', (_event, contents) => {
  for (const action of ['copy','cut','paste','pasteAndMatchStyle']) contents[action] = () => dispatched.push(action);
  contents.on('before-input-event', (event, input) => {
    if (input.control && ['c','x','v','insert'].includes(input.key.toLowerCase()) || input.shift && ['insert','delete'].includes(input.key.toLowerCase())) event.preventDefault();
  });
});
const build = Menu.buildFromTemplate.bind(Menu);
Menu.buildFromTemplate = (items) => {
  const menu = build(items); menus.push(menu);
  menu.on('menu-will-show', () => lifecycle.push('show'));
  menu.on('menu-will-close', () => lifecycle.push('close'));
  return menu;
};
let shell; let server;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check) { const end = Date.now() + 8000; while (Date.now() < end) { if (check()) return; await delay(25); } throw new Error('Native edit menu timeout'); }
const timer = setTimeout(() => app.exit(1), 25000);
async function run() {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  server = http.createServer((_request, response) => { response.setHeader('content-type', 'text/html'); response.end('<!doctype html><textarea>Native menu fixture</textarea>'); });
  const port = await listenLoopback(server);
  // No editing backend override: exercise production presenter and native method binding.
  shell = new BrowserShell(path.resolve(import.meta.dirname, '..'), createNormalProfile(HorizonShield.fromLists([]), 'persist:native-edit-menu'), { state: 'active', lists: [], detail: '' });
  await shell.open(`http://site.localhost:${port}/`); shell.window.show(); shell.window.focus();
  const contents = shell.tabs.active.contents;
  await wait(() => !contents.isLoading());
  await emulateFocusedPageForTests(contents); contents.focus();
  await contents.executeJavaScript("document.querySelector('textarea').focus();document.querySelector('textarea').select()");
  await wait(() => contents.isFocused() && contents.focusedFrame === contents.mainFrame);
  const context = async () => {
    const count = menus.length;
    contents.sendInputEvent({ type: 'keyDown', keyCode: 'F10', modifiers: ['shift'] });
    contents.sendInputEvent({ type: 'keyUp', keyCode: 'F10', modifiers: ['shift'] });
    await wait(() => menus.length > count && lifecycle.at(-1) === 'show');
    return menus.at(-1);
  };
  const menu = await context();
  assert.ok(menu.items.some((item) => item.label === 'Paste as plain text'));
  const copy = menu.items.find((item) => item.label === 'Copy');
  assert.equal(copy.enabled, true); copy.click(); assert.deepEqual(dispatched, ['copy']);
  menu.closePopup(shell.window); await delay(100); copy.click(); assert.deepEqual(dispatched, ['copy']);
  // BUG-092: Ctrl+V belongs to the page, then Chromium (canceled here by the guard); never the app.
  contents.sendInputEvent({ type: 'keyDown', keyCode: 'V', modifiers: ['control'] });
  contents.sendInputEvent({ type: 'keyUp', keyCode: 'V', modifiers: ['control'] });
  await delay(100); assert.deepEqual(dispatched, ['copy']);
  const second = await context(); second.items.find((item) => item.label === 'Paste').click();
  assert.deepEqual(dispatched, ['copy','paste']); shell.window.destroy(); await delay(150);
  assert.equal(shell.window.isDestroyed(), true);
  assert.equal(lifecycle.filter((item) => item === 'show').length, 2);
  assert.equal(lifecycle.filter((item) => item === 'close').length, 2);
  const report = { passed: true, runtime: process.versions.electron, nativeMenuLabels: menu.items.map((item) => item.label), dispatched, lifecycle,
    scope: 'Actual production menus and method binding. Clipboard methods are spies; no OS clipboard read/write or physical menu selection.' };
  fs.writeFileSync('test-results/text-editing-native-menu.json', JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
  server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); clearTimeout(timer); app.exit(0);
}
void run().catch((error) => { console.error(error); clearTimeout(timer); if (shell && !shell.window.isDestroyed()) shell.window.destroy(); server?.closeAllConnections(); server?.close(); app.exit(1); });
