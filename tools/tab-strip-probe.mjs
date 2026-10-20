/**
 * BUG-093 tab-strip reachability probe. With many long-titled tabs at 1600x1000:
 * do tabs shrink to fit, is the active (newest) tab's close button visible without
 * any scrolling, and does the mouse wheel scroll an overflowing strip?
 * Disposable TEMP profile and loopback pages only.
 *   npm run build
 *   node node_modules/electron/cli.js tools/tab-strip-probe.mjs [label]
 */
import console from 'node:console';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { URL } from 'node:url';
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
const { disableNativeOcclusionForTests } = require('../out/test/harness.js');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-tab-strip-')));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const label = process.argv[2] ?? 'probe';
const timer = setTimeout(() => { console.error('tab strip probe timeout'); app.exit(1); }, 60000);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Close button of the given tab (or the selected one) is inside the strip and on top. */
const CLOSE_VISIBLE = (selector) => `(() => {
  const strip = document.getElementById('tabs'); const box = strip.getBoundingClientRect();
  const close = strip.querySelector(${JSON.stringify(selector)}).lastElementChild; const r = close.getBoundingClientRect();
  return r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === close;
})()`;
const MEASURE = `(() => {
  const strip = document.getElementById('tabs');
  return { clientWidth: strip.clientWidth, scrollWidth: strip.scrollWidth, scrollLeft: Math.round(strip.scrollLeft),
    widths: [...strip.querySelectorAll('.tab')].map((tab) => Math.round(tab.getBoundingClientRect().width)),
    stripBox: (({ left, top, width, height }) => ({ left, top, width, height }))(strip.getBoundingClientRect()) };
})()`;

let shell; let server;
async function run() {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  server = http.createServer((request, response) => {
    const title = (new URL(request.url, 'http://x').searchParams.get('title') ?? 'Page').replace(/[<&]/g, '');
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end(`<!doctype html><title>${title}</title><p>${title}</p>`);
  });
  const port = await listenLoopback(server);
  shell = new BrowserShell(path.resolve(import.meta.dirname, '..'), createNormalProfile(HorizonShield.fromLists([]), `persist:tab-strip-${process.pid}`),
    { state: 'active', lists: [], detail: '' });
  await shell.open(); shell.window.setSize(1600, 1000); shell.window.show();
  const ui = shell.ui.webContents;
  const report = { label, runtime: process.versions.electron, window: shell.window.getSize(), counts: {} };
  const titles = ['Saved Grok Terminal App Creator', 'Nexus Drift CLAUDE.md - Claude', 'codex at DuckDuckGo', 'claudecode at DuckDuckGo', 'Google', 'dailymotion at DuckDuckGo', 'spacex at DuckDuckGo'];
  let opened = 0; let failing = false;
  for (const count of [7, 12, 24]) {
    while (opened < count) {
      if (opened > 0) await shell.command({ action: 'new-tab' });
      await shell.command({ action: 'navigate', input: `http://site.localhost:${port}/?title=${encodeURIComponent(`${titles[opened % titles.length]} ${opened + 1}`)}` });
      opened++;
    }
    while (shell.tabs.all.some((tab) => tab.contents.isLoading())) await delay(50);
    await delay(400);
    const measured = await ui.executeJavaScript(MEASURE);
    const overflow = measured.scrollWidth > measured.clientWidth;
    const activeCloseVisible = await ui.executeJavaScript(CLOSE_VISIBLE('.tab[aria-selected=true]'));
    let wheelScrolls = null;
    if (overflow) {
      // A real wheel event over the strip, as a mouse user would scroll it.
      await ui.executeJavaScript("document.getElementById('tabs').scrollLeft = 0");
      const { left, top, height } = measured.stripBox;
      ui.sendInputEvent({ type: 'mouseWheel', x: Math.round(left + 40), y: Math.round(top + height / 2), deltaX: 0, deltaY: -240, canScroll: true });
      await delay(300);
      wheelScrolls = await ui.executeJavaScript("document.getElementById('tabs').scrollLeft") > 0;
    }
    const entry = { ...measured, overflow, activeCloseVisible, wheelScrolls };
    delete entry.stripBox;
    report.counts[count] = entry;
    if (!activeCloseVisible || (overflow && !wheelScrolls) || (count <= 12 && overflow)) failing = true;
  }
  report.verdict = failing ? 'RED: tabs overflow early, the active close button is hidden or the wheel cannot reveal tabs' : 'GREEN: tabs fit or scroll; the active close button is visible';
  fs.mkdirSync('test-results', { recursive: true });
  fs.writeFileSync(`test-results/tab-strip-${label}.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  shell.window.destroy(); server.closeAllConnections(); await new Promise((resolve) => server.close(resolve));
  clearTimeout(timer); app.exit(failing ? 2 : 0);
}
void run().catch((error) => { console.error(error); clearTimeout(timer); if (shell && !shell.window.isDestroyed()) shell.window.destroy(); server?.closeAllConnections(); server?.close(); app.exit(1); });
