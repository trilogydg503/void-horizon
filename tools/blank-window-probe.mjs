/**
 * Blank-window probe. Throwaway profile, data: pages only, no network and no owner data.
 *
 * Builds the same window shape as the browser (BaseWindow, a transparent UI view over a
 * tab view) with production Chromium defaults, pushes it into the background, then reads
 * real screen pixels inside the window to see whether content came back.
 *
 * Opens a visible window and a covering window for about a minute. The screen image is
 * sampled in memory at two points inside the probe window and is never written to disk.
 *
 * Run:
 *   node node_modules/electron/cli.js tools/blank-window-probe.mjs
 *   node node_modules/electron/cli.js tools/blank-window-probe.mjs --gpu
 *   node node_modules/electron/cli.js tools/blank-window-probe.mjs --occlusion-off
 *
 * Overnight comparison (BUG-132), one copy of each, left behind other windows:
 *   node node_modules/electron/cli.js tools/blank-window-probe.mjs --watch
 *   node node_modules/electron/cli.js tools/blank-window-probe.mjs --watch --occlusion-off
 * Clicking a watch window samples it and, if blank, tries each recovery in turn. Closing
 * it ends the run. Log: test-results\blank-window-watch-*.jsonl (no pages, no addresses).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { createRequire } from 'node:module';
import { clearInterval, clearTimeout, setInterval, setTimeout } from 'node:timers';
const require = createRequire(import.meta.url);
const { app, BaseWindow, WebContentsView, desktopCapturer, powerMonitor, screen } = require('electron');

const OCCLUSION_OFF = process.argv.includes('--occlusion-off');
const GPU_STAGES = process.argv.includes('--gpu');
const WATCH = process.argv.includes('--watch');
const WATCH_SELFTEST = process.argv.includes('--watch-selftest');
if (OCCLUSION_OFF) app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-blank-probe-'));
app.setPath('userData', temporary);
app.on('window-all-closed', () => undefined);
app.on('child-process-gone', (_event, details) => console.log(`CHILD GONE ${details.type} ${details.reason}`));

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const page = (color) => `data:text/html,<!doctype html><html><body style="margin:0;background:${color}"><script>
window.__rafs=0;window.__seen=[document.visibilityState];
const tick=()=>{window.__rafs++;requestAnimationFrame(tick)};requestAnimationFrame(tick);
document.addEventListener('visibilitychange',()=>window.__seen.push(document.visibilityState));
</script></body></html>`;
const results = [];
let win; let ui; let tab; let cover; let helper;

async function pixels() {
  const bounds = win.getContentBounds();
  const display = screen.getDisplayMatching(bounds);
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: display.size });
  const source = sources.find((item) => item.display_id === String(display.id)) ?? sources[0];
  const image = source.thumbnail; const size = image.getSize(); const bitmap = image.toBitmap();
  const read = (x, y) => {
    const px = Math.max(0, Math.min(size.width - 1, Math.round((x - display.bounds.x) * size.width / display.bounds.width)));
    const py = Math.max(0, Math.min(size.height - 1, Math.round((y - display.bounds.y) * size.height / display.bounds.height)));
    const at = (py * size.width + px) * 4;
    return [bitmap[at + 2], bitmap[at + 1], bitmap[at]];
  };
  const name = (rgb) => {
    // Displays with a colour profile shift exact values (0,255,120 reads 0,255,48), so match by dominant channel.
    if (rgb[0] > 200 && rgb[1] < 60) return 'TAB';
    if (rgb[1] > 200 && rgb[0] < 60) return 'UI';
    if (rgb[0] < 40 && rgb[1] < 40 && rgb[2] < 40) return 'BLANK';
    return `other(${rgb.join(',')})`;
  };
  return {
    ui: name(read(bounds.x + bounds.width / 2, bounds.y + 60)),
    tab: name(read(bounds.x + bounds.width / 2, bounds.y + 132 + (bounds.height - 132) / 2)),
  };
}

async function pageState(contents) {
  const before = await contents.executeJavaScript('window.__rafs');
  await delay(350);
  const after = await contents.executeJavaScript('window.__rafs');
  return { visibility: await contents.executeJavaScript('document.visibilityState'), frames: after - before };
}

async function sample(stage, label) {
  const [uiState, tabState] = await Promise.all([pageState(ui.webContents), pageState(tab.webContents)]);
  const entry = { stage, label, screen: await pixels(), ui: uiState, tab: tabState, focused: win.isFocused(), minimized: win.isMinimized() };
  results.push(entry);
  console.log(JSON.stringify(entry));
  return entry;
}

/** Only meaningful while this window is in front; otherwise the pixels belong to something else. */
const blank = (entry) => win.isFocused() && (entry.screen.ui !== 'UI' || entry.screen.tab !== 'TAB');

function layout() {
  const { width, height } = win.getContentBounds();
  ui.setBounds({ x: 0, y: 0, width, height });
  tab.setBounds({ x: 0, y: 132, width, height: height - 132 });
}

async function pressure() {
  await helper.webContents.debugger.sendCommand('Memory.simulatePressureNotification', { level: 'critical' });
}

function showCover() {
  const bounds = win.getBounds();
  cover = new BaseWindow({ x: bounds.x - 40, y: bounds.y - 40, width: bounds.width + 80, height: bounds.height + 80, backgroundColor: '#336699', alwaysOnTop: true, title: 'Probe cover' });
}
function hideCover() { if (cover && !cover.isDestroyed()) cover.destroy(); cover = undefined; }

/** Tries the gentlest recovery first; reports the first one that brings pixels back. */
async function recover(stage) {
  const attempts = [
    ['invalidate', () => { ui.webContents.invalidate(); tab.webContents.invalidate(); }],
    ['view setBounds nudge', () => {
      const { width, height } = win.getContentBounds();
      ui.setBounds({ x: 0, y: 0, width: width - 1, height }); tab.setBounds({ x: 0, y: 132, width: width - 1, height: height - 132 });
      layout();
    }],
    ['view hide/show', () => { ui.setVisible(false); tab.setVisible(false); ui.setVisible(true); tab.setVisible(true); }],
    ['real window resize', () => { const b = win.getBounds(); win.setBounds({ ...b, width: b.width + 8 }); layout(); }],
  ];
  for (const [label, run] of attempts) {
    run(); await delay(1000);
    const entry = await sample(stage, `recover: ${label}`);
    if (!blank(entry)) return label;
  }
  return 'none';
}

async function scenario(stage, background, foreground) {
  await background();
  await delay(2500);
  await sample(stage, 'in background');
  await foreground();
  await delay(250);
  await sample(stage, '+0.25s after return');
  await delay(1500);
  const settled = await sample(stage, '+2s after return');
  const verdict = blank(settled) ? `BLANK, recovered by: ${await recover(stage)}` : 'content returned';
  console.log(`RESULT ${stage}: ${verdict}`);
  results.push({ stage, verdict });
}

const coverOnly = async () => { showCover(); };
const coverWithPressure = async () => { showCover(); await delay(1500); await pressure(); };
const minimizeWithPressure = async () => { win.minimize(); await delay(1500); await pressure(); };
const uncover = async () => { hideCover(); win.focus(); };
const restore = async () => { win.restore(); win.focus(); };
const gpuCrash = async () => {
  helper.webContents.loadURL('chrome://gpucrash').catch(() => undefined);
  await delay(2500);
};

/** Stays open like the real browser and records what happened while it sat in the background. */
async function watch() {
  const arm = OCCLUSION_OFF ? 'occlusion-off' : 'default';
  fs.mkdirSync('test-results', { recursive: true });
  const logFile = path.join('test-results', `blank-window-watch-${arm}-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`);
  const log = (event, data = {}) => {
    const line = JSON.stringify({ at: new Date().toISOString(), arm, event, ...data });
    fs.appendFileSync(logFile, `${line}\n`);
    console.log(line);
  };
  log('start', { electron: process.versions.electron, chrome: process.versions.chrome });
  for (const name of ['lock-screen', 'unlock-screen', 'suspend', 'resume', 'on-ac', 'on-battery', 'shutdown']) powerMonitor.on(name, () => log(name));
  for (const name of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(name, () => log(name));
  app.on('child-process-gone', (_event, details) => log('child-process-gone', { type: details.type, reason: details.reason }));
  for (const name of ['minimize', 'restore', 'show', 'hide']) win.on(name, () => log(`window-${name}`));

  let last = '';
  const poll = async () => {
    if (win.isDestroyed()) return;
    const now = `${await ui.webContents.executeJavaScript('document.visibilityState')}/${await tab.webContents.executeJavaScript('document.visibilityState')}`;
    if (now !== last) { log('visibility', { uiAndTab: now }); last = now; }
  };
  const poller = setInterval(() => void poll().catch((error) => log('poll-error', { message: String(error) })), 60000);
  void poll();

  let checking = false;
  const check = async () => {
    if (checking || win.isDestroyed()) return;
    checking = true;
    try {
      await delay(1500);
      if (!win.isFocused()) { log('check-skipped', { reason: 'focus left before sampling' }); return; }
      const before = await sample('watch', 'on focus');
      log('check', { screen: before.screen, ui: before.ui, tab: before.tab });
      if (blank(before)) log('BLANK', { recoveredBy: await recover('watch') });
    } finally { checking = false; }
  };
  win.on('focus', () => void check().catch((error) => log('check-error', { message: String(error) })));

  const closed = new Promise((resolve) => win.once('closed', resolve));
  if (WATCH_SELFTEST) {
    showCover(); await delay(2500); await poll();
    hideCover(); win.focus(); await delay(3000); await poll();
    win.destroy();
  }
  await closed;
  clearInterval(poller);
  log('end');
}

async function main() {
  await app.whenReady();
  win = new BaseWindow({ x: OCCLUSION_OFF ? 200 : 120, y: OCCLUSION_OFF ? 140 : 80, width: 1000, height: 700, backgroundColor: '#080d12', title: `VOID HORIZON blank-window probe${OCCLUSION_OFF ? ' (occlusion off)' : ' (default)'}` });
  ui = new WebContentsView({ webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  tab = new WebContentsView({ webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  helper = new WebContentsView();
  win.contentView.addChildView(tab);
  win.contentView.addChildView(ui);
  ui.setBackgroundColor('#00000000');
  layout();
  await Promise.all([
    tab.webContents.loadURL(page('rgb(255,0,200)')),
    ui.webContents.loadURL(`data:text/html,<!doctype html><html><body style="margin:0;background:transparent"><div style="height:132px;background:rgb(0,255,120)"></div><script>
window.__rafs=0;window.__seen=[document.visibilityState];const tick=()=>{window.__rafs++;requestAnimationFrame(tick)};requestAnimationFrame(tick);
document.addEventListener('visibilitychange',()=>window.__seen.push(document.visibilityState));</script></body></html>`),
  ]);
  helper.webContents.debugger.attach('1.3');
  win.focus();
  await delay(1000);
  console.log(`RUNTIME electron=${process.versions.electron} chrome=${process.versions.chrome} occlusionOff=${OCCLUSION_OFF}`);
  await sample('baseline', 'visible in front');
  if (WATCH || WATCH_SELFTEST) { await watch(); return; }
  await scenario('covered', coverOnly, uncover);
  await scenario('covered + memory pressure', coverWithPressure, uncover);
  await scenario('minimized + memory pressure', minimizeWithPressure, restore);
  if (GPU_STAGES) await scenario('covered + GPU process crash', async () => { showCover(); await delay(1500); await gpuCrash(); }, uncover);
  const history = { ui: await ui.webContents.executeJavaScript('window.__seen'), tab: await tab.webContents.executeJavaScript('window.__seen') };
  console.log(`HISTORY ${JSON.stringify(history)}`);
}

const guard = WATCH ? undefined : setTimeout(() => { console.log('PROBE TIMEOUT'); app.exit(2); }, 240000);
main().then(() => {
  clearTimeout(guard); hideCover();
  // Chromium still holds this folder, so removal may fail; a leftover in %TEMP% must never block exit.
  try { fs.rmSync(temporary, { recursive: true, force: true }); } catch { /* Left in %TEMP%. */ }
  app.exit(0);
}, (error) => { console.error('PROBE ERROR', error); app.exit(1); });
