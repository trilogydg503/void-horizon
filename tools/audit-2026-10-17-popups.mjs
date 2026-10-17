/** Native policy audit: isolated TEMP profile and loopback fixture; no owner data. */
import assert from 'node:assert/strict';
import console from 'node:console';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { setTimeout, clearTimeout } from 'node:timers';
import { createRequire } from 'node:module';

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
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-audit-20261017-'));
app.setPath('userData', path.join(temporary, 'profile'));
app.setPath('downloads', temporary);
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check) {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await check()) return; await delay(40); }
  throw new Error('Audit fixture readiness timed out');
}
let owner;
let server;
const watchdog = setTimeout(() => app.exit(1), 60000);
// Let Electron finish evaluating the ESM entry before awaiting its ready event.
async function run() {
try {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  let port;
  const button = '<!doctype html><style>body{margin:0}button{width:200px;height:100px}</style>'
    + '<button onclick="window.clicked = true; try { window.lastBlob = window.URL.createObjectURL(new window.Blob([\'fixture\'],{type:\'text/plain\'})); window.popupNull = window.open(window.lastBlob) === null; } catch(error) { window.popupError = String(error); }">Open document</button>';
  server = http.createServer((request, response) => {
    response.setHeader('Content-Type', 'text/html');
    response.end(request.url === '/parent'
      ? `<!doctype html><style>body{margin:0}iframe{border:0;width:500px;height:300px}</style><iframe src="http://cdn.localhost:${port}/child"></iframe>`
      : button);
  });
  port = await listenLoopback(server);
  const profile = createNormalProfile(HorizonShield.fromLists([]), 'persist:audit-popups');
  owner = new BrowserShell(path.resolve(import.meta.dirname, '..'), profile, { state: 'active', lists: [], detail: 'Audit fixture' });
  await owner.open();
  const tab = owner.tabs.active;
  await emulateFocusedPageForTests(tab.contents);
  const observations = [];
  for (const route of ['/top', '/parent']) {
    await owner.tabs.navigate(tab, `http://site.localhost:${port}${route}`);
    await wait(() => tab.contents.mainFrame.framesInSubtree.some((frame) => !frame.detached && frame.url.includes(route === '/parent' ? '/child' : '/top')));
    const frame = tab.contents.mainFrame.framesInSubtree.find((frame) => !frame.detached && frame.url.includes(route === '/parent' ? '/child' : '/top'));
    await wait(() => frame.executeJavaScript("!!document.querySelector('button')"));
    const previous = owner.tabs.popupLog.length;
    owner.window.show(); owner.window.focus(); tab.contents.focus();
    await delay(200);
    console.log('Ready', route, await frame.executeJavaScript("({url:location.href,button:document.querySelector('button').getBoundingClientRect().toJSON(),onclick:String(document.querySelector('button').onclick),visible:document.visibilityState})"));
    tab.contents.sendInputEvent({ type: 'mouseDown', x: 30, y: 30, button: 'left', clickCount: 1 });
    tab.contents.sendInputEvent({ type: 'mouseUp', x: 30, y: 30, button: 'left', clickCount: 1 });
    await delay(200);
    console.log('Clicked', route, await frame.executeJavaScript('({clicked:window.clicked,source:window.lastBlob,popupNull:window.popupNull,error:window.popupError})'), tab.lastUserActivation, owner.tabs.popupLog.length);
    // Electron's top-contents input does not reliably route into OOPIFs. Keep
    // its real input activation, then dispatch this fixture button in its frame.
    if (!await frame.executeJavaScript('window.clicked === true')) {
      assert.ok(Date.now() - tab.lastUserActivation < 5000, 'Real input activation was recorded');
      console.log('Fixture frame-click fallback', route);
      await frame.executeJavaScript("document.querySelector('button').click()", true);
    }
    await wait(() => owner.tabs.popupLog.length > previous);
    const decision = owner.tabs.popupLog.at(-1);
    observations.push({ route, topOrigin: tab.contents.mainFrame.origin, initiatingOrigin: frame.origin, allowed: decision.allowed, reason: decision.reason, expectedAllowed: true });
    for (const popup of owner.tabs.all.filter((item) => item !== tab)) await owner.tabs.closeTab(popup.id);
    owner.tabs.activate(tab.id);
  }
  assert.equal(observations[0].allowed, true, 'Top-frame positive control');
  fs.writeFileSync('test-results/audit-2026-10-17-popups.json', JSON.stringify({ runtime: process.versions, observations }, null, 2));
  console.log(JSON.stringify(observations, null, 2));
  await owner.tabs.closeAll(); owner.window.destroy();
  server.closeAllConnections(); await new Promise((resolve) => server.close(resolve));
  clearTimeout(watchdog); app.exit(0);
} catch (error) {
  console.error(error);
  if (owner && !owner.window.isDestroyed()) owner.window.destroy();
  server?.closeAllConnections(); server?.close();
  clearTimeout(watchdog); app.exit(1);
}
}
void run();
