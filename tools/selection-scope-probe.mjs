/** Disposable new-tab selection probe; never invokes a native clipboard command. */
import assert from 'node:assert/strict';
import console from 'node:console';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { createRequire } from 'node:module';
import { setTimeout, clearTimeout } from 'node:timers';
const require = createRequire(import.meta.url);
const { app } = require('electron');
const { BrowserShell } = require('../out/src/main/browser-shell.js');
const { applyAppHardening } = require('../out/src/main/hardening.js');
const { createNormalProfile } = require('../out/src/main/profiles.js');
const { HorizonShield } = require('../out/src/main/shield/shield.js');
const { installCosmeticIpc } = require('../out/src/main/shield/cosmetics.js');
const { isWebsiteTab } = require('../out/src/main/tabs.js');
const { registerUiScheme } = require('../out/src/main/ui-protocol.js');
const { disableNativeOcclusionForTests, emulateFocusedPageForTests } = require('../out/test/harness.js');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-selection-scope-')));
app.setPath('downloads', app.getPath('userData'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
app.on('web-contents-created', (_event, contents) => {
  for (const action of ['copy','cut','paste','pasteAndMatchStyle']) contents[action] = () => { throw new Error('Native clipboard refused by fixture'); };
  contents.on('before-input-event', (event, input) => {
    if (input.control && ['c','x','v','insert'].includes(input.key.toLowerCase()) || input.shift && ['insert','delete'].includes(input.key.toLowerCase())) event.preventDefault();
  });
});
let shell;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const timer = setTimeout(() => app.exit(1), 15000);
async function run() {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const editing = { execute: (contents, action) => { if (['selectAll','undo','redo'].includes(action)) contents[action](); }, present: () => () => undefined };
  shell = new BrowserShell(path.resolve(import.meta.dirname, '..'), createNormalProfile(HorizonShield.fromLists([]), 'persist:selection-scope'), { state: 'active', lists: [], detail: 'Selection fixture' }, undefined, undefined, undefined, undefined, { editing });
  await shell.open(); shell.window.show(); shell.window.focus();
  const contents = shell.ui.webContents;
  await emulateFocusedPageForTests(contents); contents.focus();
  await contents.executeJavaScript('document.activeElement.blur();document.body.tabIndex=-1;document.body.focus()');
  const select = async () => {
    contents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers: ['control'] });
    contents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers: ['control'] });
    await delay(100); return await contents.executeJavaScript('String(getSelection())');
  };
  const before = await select();
  let after;
  if (process.argv.includes('--probe-style')) {
    await contents.insertCSS('header,#fullscreen-strip,button,select{user-select:none}input,textarea,[contenteditable],#real-url,#fullscreen-origin{user-select:text}');
    after = await select();
    assert.match(after, /Room to explore/); assert.doesNotMatch(after, /DuckDuckGo|Private \+|Find \/ Zoom/);
  }
  const report = { runtime: process.versions.electron, before, after, scope: 'Native Select all, no clipboard access; fixture text only' };
  const name = process.argv.includes('--probe-style') ? 'selection-style-probe' : 'selection-baseline';
  fs.writeFileSync(`test-results/${name}.json`, JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
  shell.window.destroy(); clearTimeout(timer); app.exit(0);
}
void run().catch((error) => { console.error(error); clearTimeout(timer); if (shell && !shell.window.isDestroyed()) shell.window.destroy(); app.exit(1); });
