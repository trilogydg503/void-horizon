/** Read-only editing baseline: every clipboard shortcut is canceled before Chromium. */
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
const { app, Menu, webContents } = require('electron');
const { BrowserShell } = require('../out/src/main/browser-shell.js');
const { applyAppHardening } = require('../out/src/main/hardening.js');
const { createNormalProfile } = require('../out/src/main/profiles.js');
const { HorizonShield } = require('../out/src/main/shield/shield.js');
const { installCosmeticIpc } = require('../out/src/main/shield/cosmetics.js');
const { isWebsiteTab } = require('../out/src/main/tabs.js');
const { registerUiScheme } = require('../out/src/main/ui-protocol.js');
const { listenLoopback } = require('../out/test/fixtures/loopback.js');
const { disableNativeOcclusionForTests, emulateFocusedPageForTests } = require('../out/test/harness.js');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-edit-baseline-')));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
let shell; let server;
const timer = setTimeout(() => app.exit(1), 25000);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function run() {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  server = http.createServer((_request, response) => { response.setHeader('content-type', 'text/html'); response.end('<!doctype html><textarea style="width:300px;height:100px">Fixture text</textarea>'); });
  const port = await listenLoopback(server);
  const editing = { execute: (contents, action) => { if (!['copy','cut','paste','pasteAndMatchStyle'].includes(action)) contents[action](); }, present: () => () => undefined };
  shell = new BrowserShell(path.resolve(import.meta.dirname, '..'), createNormalProfile(HorizonShield.fromLists([]), 'persist:edit-baseline'), { state: 'active', lists: [], detail: '' }, undefined, undefined, undefined, undefined, { editing });
  await shell.open(`http://site.localhost:${port}/`); shell.window.show(); shell.window.focus();
  const contents = shell.tabs.active.contents;
  await emulateFocusedPageForTests(contents); contents.focus();
  const handlers = contents.listenerCount('context-menu');
  const captured = [];
  contents.on('context-menu', (_event, params) => captured.push({ source: params.menuSourceType, editable: params.isEditable,
    copy: params.editFlags.canCopy, frameOwned: params.frame?.top === contents.mainFrame,
    frameFocused: params.frame === contents.focusedFrame, focusedContents: webContents.getFocusedWebContents() === contents }));
  const intercepted = [];
  contents.on('before-input-event', (event, input) => {
    if (input.control && ['c','x','v'].includes(input.key.toLowerCase())) {
      intercepted.push({ key: input.key, appHandled: event.defaultPrevented }); event.preventDefault();
    }
  });
  await contents.executeJavaScript("document.querySelector('textarea').focus(); document.querySelector('textarea').select()");
  contents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers: ['control'] });
  contents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers: ['control'] });
  contents.sendInputEvent({ type: 'mouseDown', x: 30, y: 30, button: 'right', clickCount: 1 });
  contents.sendInputEvent({ type: 'mouseUp', x: 30, y: 30, button: 'right', clickCount: 1 });
  await delay(150);
  contents.sendInputEvent({ type: 'keyDown', keyCode: 'F10', modifiers: ['shift'] });
  contents.sendInputEvent({ type: 'keyUp', keyCode: 'F10', modifiers: ['shift'] });
  await delay(150);
  for (const key of ['C','X','V']) {
    contents.sendInputEvent({ type: 'keyDown', keyCode: key, modifiers: ['control'] });
    contents.sendInputEvent({ type: 'keyUp', keyCode: key, modifiers: ['control'] });
  }
  await delay(150);
  const selection = await contents.executeJavaScript('document.activeElement.selectionEnd - document.activeElement.selectionStart');
  assert.ok(selection > 0); assert.ok(captured.length >= 1);
  const report = { runtime: process.versions.electron, appContextMenuHandlers: handlers, nativeSelectAllWorks: selection > 0, captured, clipboardShortcutsCanceledByProbe: intercepted };
  if (process.argv.includes('--native-menu-focus')) {
    const menu = Menu.buildFromTemplate([{ label: 'Fixture only', enabled: false }]);
    menu.popup({ window: shell.window, frame: contents.mainFrame });
    await delay(150);
    report.nativeMenuFocus = { contentsFocused: contents.isFocused(), frameFocused: contents.focusedFrame === contents.mainFrame,
      focusedContents: webContents.getFocusedWebContents() === contents };
    menu.closePopup(shell.window); await delay(50);
  }
  fs.writeFileSync('test-results/text-editing-baseline.json', JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
  shell.window.destroy(); server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); clearTimeout(timer); app.exit(0);
}
void run().catch((error) => { console.error(error); clearTimeout(timer); if (shell && !shell.window.isDestroyed()) shell.window.destroy(); server?.closeAllConnections(); server?.close(); app.exit(1); });
