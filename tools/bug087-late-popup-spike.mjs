/** Pinned-runtime cancellation spike. TEMP profile; loopback only; no owner data. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { URL } from 'node:url';
import { createRequire } from 'node:module';
import { setTimeout, clearTimeout } from 'node:timers';
const require = createRequire(import.meta.url);
const { app, BaseWindow, WebContentsView } = require('electron');
const { applyAppHardening } = require('../out/src/main/hardening.js');
const { createNormalProfile } = require('../out/src/main/profiles.js');
const { HorizonShield } = require('../out/src/main/shield/shield.js');
const { installCosmeticIpc } = require('../out/src/main/shield/cosmetics.js');
const { WEBSITE_WEB_PREFERENCES } = require('../out/src/main/tabs.js');
const { listenLoopback } = require('../out/test/fixtures/loopback.js');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-late-popup-'));
app.setPath('userData', temporary); app.setPath('downloads', temporary);
applyAppHardening(); app.on('window-all-closed', () => undefined);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check) {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) { if (await check()) return; await delay(20); }
  throw new Error('Late popup spike timeout');
}
let window; let server;
const guests = []; const observations = [];
const timeout = setTimeout(() => app.exit(1), 45000);
async function run() {
  await app.whenReady();
  installCosmeticIpc(() => false); // Answer sync preload queries, grant no page privileges.
  let port;
  server = http.createServer((request, response) => {
    response.setHeader('content-type', 'text/html');
    response.end(request.url === '/top'
      ? `<!doctype html><iframe src="http://cdn.localhost:${port}/child"></iframe>`
      : '<!doctype html><p>child</p>');
  });
  port = await listenLoopback(server);
  const profile = createNormalProfile(HorizonShield.fromLists([]), 'persist:late-popup');
  window = new BaseWindow({ show: false });
  const view = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: profile.session } });
  window.contentView.addChildView(view);
  const contents = view.webContents;
  let expected; let forceDeny = false;
  contents.prependListener('-add-new-contents', (event, guest) => {
    const frame = guest.opener;
    const allowed = !forceDeny; // Discovery only: inspect browser navigation attribution even with null opener.
    const observation = { origin: frame?.origin, expectedOrigin: new URL(expected).origin, allowed, starts: [], loaded: false, destroyed: false };
    observations.push(observation); guests.push(guest);
    guest.on('did-start-navigation', (event) => observation.starts.push(event.url));
    guest.on('will-frame-navigate', (event) => { observation.initiator = event.initiator?.origin; observation.initiatorOwned = event.initiator?.top === contents.mainFrame; });
    guest.on('did-finish-load', () => { observation.loaded = true; });
    guest.once('destroyed', () => { observation.destroyed = true; });
    if (!allowed) event.preventDefault();
  });
  contents.setWindowOpenHandler(() => ({ action: 'allow', outlivesOpener: true,
    overrideBrowserWindowOptions: { webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: profile.session } },
    createWindow: ({ webContents: guest }) => { assert.ok(guest); return guest; },
  }));
  await contents.loadURL(`http://site.localhost:${port}/top`);
  await wait(() => contents.mainFrame.frames.some((frame) => frame.url.endsWith('/child')));
  const child = contents.mainFrame.frames.find((frame) => frame.url.endsWith('/child'));
  const top = contents.mainFrame;
  for (const frame of [top, child]) {
    expected = await frame.executeJavaScript("URL.createObjectURL(new Blob(['<!doctype html><p>blob</p>'], {type:'text/html'}))");
    console.log('Opening', frame.origin, expected);
    await frame.executeJavaScript(`window.open(${JSON.stringify(expected)}) !== null`, true);
    console.log('Created', observations);
    await wait(() => observations.at(-1)?.loaded === true);
    assert.equal(observations.at(-1).allowed, true);
  }
  forceDeny = true;
  expected = await child.executeJavaScript("URL.createObjectURL(new Blob(['blocked'], {type:'text/html'}))");
  await child.executeJavaScript(`window.open(${JSON.stringify(expected)})`, true);
  await wait(() => observations.at(-1)?.destroyed === true);
  await delay(150);
  assert.equal(observations.at(-1).loaded, false);
  assert.deepEqual(observations.at(-1).starts, []);
  fs.writeFileSync('test-results/bug087-late-spike.json', JSON.stringify({ runtime: process.versions, observations }, null, 2));
  console.log(JSON.stringify(observations, null, 2));
  for (const guest of guests) if (!guest.isDestroyed()) guest.close();
  window.destroy(); server.closeAllConnections(); await new Promise((resolve) => server.close(resolve));
  clearTimeout(timeout); app.exit(0);
}
void run().catch((error) => { console.error(error); clearTimeout(timeout); if (window && !window.isDestroyed()) window.destroy(); server?.closeAllConnections(); server?.close(); app.exit(1); });
