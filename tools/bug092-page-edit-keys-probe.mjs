/**
 * BUG-092 probe: do website keydown handlers see Windows editing shortcuts?
 *
 * Clipboard safety: the fixture page cancels every clipboard-class keydown
 * (C/X/V/Insert/Delete combinations) itself, so Chromium never runs a default
 * Copy/Cut/Paste. The app editing backend is replaced by a recorder that only
 * forwards native Select all/Undo/Redo, and native clipboard methods throw.
 *
 * Run after `npm run build`:
 *   node node_modules/electron/cli.js tools/bug092-page-edit-keys-probe.mjs
 */
import console from 'node:console';
import fs from 'node:fs';
import http from 'node:http';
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
const { listenLoopback } = require('../out/test/fixtures/loopback.js');
const { disableNativeOcclusionForTests, emulateFocusedPageForTests } = require('../out/test/harness.js');

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-bug092-')));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
app.on('web-contents-created', (_event, contents) => {
  for (const action of ['copy', 'cut', 'paste', 'pasteAndMatchStyle'])
    contents[action] = () => { throw new Error('Probe refused native OS clipboard access'); };
});
const timer = setTimeout(() => { console.error('BUG-092 probe timeout'); app.exit(1); }, 30000);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const PAGE = [
  '<!doctype html><meta charset="utf-8"><title>Shortcut owner</title>',
  '<input id="locked" readonly>',
  '<textarea id="field" style="width:300px;height:100px"></textarea>',
  '<script>',
  'window.seen = []; window.ownsAll = true;',
  '// C, X, V, Insert, Delete: always canceled so no default clipboard command can run.',
  'const clipboardKey = (e) => [67, 88, 86, 45, 46].includes(e.keyCode);',
  "addEventListener('keydown', (e) => {",
  '  if (!e.ctrlKey && !e.shiftKey) return;',
  "  window.seen.push((e.ctrlKey ? 'Ctrl+' : '') + (e.shiftKey ? 'Shift+' : '') + e.keyCode);",
  '  if (window.ownsAll || clipboardKey(e)) e.preventDefault();',
  '}, true);',
  '</script>',
].join('\n');

/** [Electron keyCode, modifiers, DOM keyCode the page should report]. */
const COMBOS = [
  ['Z', ['control'], 90], ['Y', ['control'], 89], ['Z', ['control', 'shift'], 90], ['A', ['control'], 65],
  ['C', ['control'], 67], ['X', ['control'], 88], ['V', ['control'], 86], ['V', ['control', 'shift'], 86],
  ['Insert', ['control'], 45], ['Insert', ['shift'], 45], ['Delete', ['shift'], 46],
];

let shell; let server;
async function run() {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  server = http.createServer((_request, response) => { response.setHeader('content-type', 'text/html; charset=utf-8'); response.end(PAGE); });
  const port = await listenLoopback(server);
  const actions = [];
  const editing = {
    execute: (contents, action) => { actions.push(action); if (['selectAll', 'undo', 'redo'].includes(action)) contents[action](); },
    present: () => () => undefined,
  };
  shell = new BrowserShell(path.resolve(import.meta.dirname, '..'), createNormalProfile(HorizonShield.fromLists([]), `persist:bug092-${process.pid}`),
    { state: 'active', lists: [], detail: '' }, undefined, undefined, undefined, undefined, { editing });
  await shell.open(`http://site.localhost:${port}/`); shell.window.show(); shell.window.focus();
  const contents = shell.tabs.active.contents;
  while (contents.isLoading()) await delay(25);
  await emulateFocusedPageForTests(contents); contents.focus();
  // Read-only and empty: even an uncanceled clipboard command would be disabled.
  await contents.executeJavaScript("document.getElementById('locked').focus()");
  if (await contents.executeJavaScript('window.ownsAll') !== true) throw new Error('Fixture shortcut owner missing; refusing to send keys');
  // Native focus settles asynchronously; keys sent earlier never reach any page.
  for (let i = 0; i < 80 && !(contents.isFocused() && await contents.executeJavaScript('document.hasFocus()')); i++) await delay(25);
  await delay(200);
  const press = async (keyCode, modifiers) => {
    contents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
    contents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
    await delay(60);
  };

  // Phase 1: the page owns every editing shortcut (Docs, Monaco, xterm.js style).
  for (const [key, modifiers] of COMBOS) await press(key, modifiers);
  const lockedValue = await contents.executeJavaScript("document.getElementById('locked').value");
  const seen = await contents.executeJavaScript('window.seen.slice()');
  const appActionsWhilePageOwned = actions.splice(0);

  // Phase 2: the page leaves non-clipboard keys native; Chromium must still edit.
  await contents.executeJavaScript("window.ownsAll = false; const f = document.getElementById('field'); f.value = ''; f.focus()");
  for (const ch of 'abc') {
    contents.sendInputEvent({ type: 'keyDown', keyCode: ch });
    contents.sendInputEvent({ type: 'char', keyCode: ch });
    contents.sendInputEvent({ type: 'keyUp', keyCode: ch });
  }
  await delay(100);
  const typed = await contents.executeJavaScript("document.getElementById('field').value");
  await press('A', ['control']);
  const selectAll = await contents.executeJavaScript("(() => { const f = document.getElementById('field'); return f.selectionEnd - f.selectionStart; })()");
  await press('Z', ['control']);
  const afterUndo = await contents.executeJavaScript("document.getElementById('field').value");
  await press('Y', ['control']);
  const afterRedo = await contents.executeJavaScript("document.getElementById('field').value");
  await press('Z', ['control']);
  await press('Z', ['control', 'shift']);
  const afterShiftRedo = await contents.executeJavaScript("document.getElementById('field').value");

  const expected = COMBOS.map(([, modifiers, code]) => (modifiers.includes('control') ? 'Ctrl+' : '') + (modifiers.includes('shift') ? 'Shift+' : '') + code);
  const missing = expected.filter((combo) => !seen.includes(combo));
  const report = {
    runtime: process.versions.electron,
    pageSawKeydown: seen, pageMissedKeydown: missing, appActionsWhilePageOwned, lockedValue,
    pageSawAfterRelease: await contents.executeJavaScript('window.seen.slice(' + seen.length + ')'),
    nativeAfterRelease: { typed, selectAllLength: selectAll, afterUndo, afterRedo, afterShiftRedo },
  };
  const green = missing.length === 0 && appActionsWhilePageOwned.length === 0 && lockedValue === ''
    && typed === 'abc' && selectAll === 3 && afterUndo !== 'abc' && afterRedo === 'abc' && afterShiftRedo === 'abc';
  report.verdict = green ? 'GREEN: page owns its shortcuts; native editing still works' : 'RED: page keydown or native editing broken';
  fs.mkdirSync('test-results', { recursive: true });
  // Separate files keep the reproduction and the repaired result side by side.
  fs.writeFileSync(`test-results/bug092-page-keys-${green ? 'green' : 'red'}.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  shell.window.destroy(); server.closeAllConnections(); await new Promise((resolve) => server.close(resolve));
  clearTimeout(timer); app.exit(green ? 0 : 2);
}
void run().catch((error) => { console.error(error); clearTimeout(timer); if (shell && !shell.window.isDestroyed()) shell.window.destroy(); server?.closeAllConnections(); server?.close(); app.exit(1); });
