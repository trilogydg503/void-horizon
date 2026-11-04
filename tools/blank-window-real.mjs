/**
 * BUG-132 instrument: the real BrowserShell and TabManager in a throwaway signed-out profile,
 * production Chromium defaults, loading a real site. Logs view bounds, view visibility and page
 * visibility at every window event. When screen pixels show a blank window, tries repairs one at
 * a time, gentlest first, and logs the first that works. Pixels stay in memory.
 *
 * Build first: npm run build
 * Owner mode (use it by hand; closing the window ends the run):
 *   node node_modules/electron/cli.js tools/blank-window-real.mjs
 * Automatic mode (minimizes and restores itself, takes focus each time):
 *   node node_modules/electron/cli.js tools/blank-window-real.mjs --cycles=20
 * Log: test-results\blank-window-real-*.jsonl (no addresses, titles or page content).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { clearInterval, setInterval, setTimeout } from 'node:timers';
const require = createRequire(import.meta.url);
const { app, desktopCapturer, screen } = require('electron');
const { applyAppHardening } = require('../out/src/main/hardening.js');
const { BrowserShell } = require('../out/src/main/browser-shell.js');
const { createNormalProfile } = require('../out/src/main/profiles.js');
const { HorizonShield } = require('../out/src/main/shield/shield.js');
const { installCosmeticIpc } = require('../out/src/main/shield/cosmetics.js');
const { isWebsiteTab } = require('../out/src/main/tabs.js');
const { registerUiScheme } = require('../out/src/main/ui-protocol.js');

const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1];
const CYCLES = Number(option('cycles') ?? 0);
const AWAY_MS = Number(option('away-ms') ?? 4000);
const SITE = option('site') ?? 'https://www.youtube.com/';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

applyAppHardening();
registerUiScheme();
app.on('window-all-closed', () => undefined);
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-blank-real-')));
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
const logFile = path.join(ROOT, 'test-results', `blank-window-real-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`);
function log(event, data = {}) {
  const line = JSON.stringify({ at: new Date().toISOString(), event, ...data });
  fs.appendFileSync(logFile, `${line}\n`);
  console.log(line);
}

let shell;
const tabView = () => shell.tabs.active?.view;
const tabContents = () => shell.tabs.active?.contents;

/** Main-process view of the layout. `wrong` is true when a view does not fill its expected area. */
function layoutState() {
  const content = shell.window.getContentBounds();
  const ui = shell.ui.getBounds();
  const view = tabView();
  const tab = view?.getBounds();
  const wrong = ui.width !== content.width || ui.height !== content.height
    || (tab !== undefined && view.getVisible() && (tab.width !== content.width || tab.height !== Math.max(0, content.height - 132)));
  return {
    minimized: shell.window.isMinimized(), focused: shell.window.isFocused(), content: [content.width, content.height],
    ui: [ui.x, ui.y, ui.width, ui.height], uiVisible: shell.ui.getVisible(),
    tab: tab && [tab.x, tab.y, tab.width, tab.height], tabVisible: view?.getVisible(), wrong,
  };
}

async function pageState() {
  const read = async (contents) => {
    if (!contents || contents.isDestroyed()) return 'none';
    return await contents.executeJavaScript('`${document.visibilityState} ${innerWidth}x${innerHeight}`');
  };
  return { uiPage: await read(shell.ui.webContents), tabPage: await read(tabContents()) };
}

/** Share of sampled points that are the bare window background, for the toolbar and the page area. */
async function pixels() {
  const bounds = shell.window.getContentBounds();
  const display = screen.getDisplayMatching(bounds);
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: display.size });
  const source = sources.find((item) => item.display_id === String(display.id)) ?? sources[0];
  const image = source.thumbnail; const size = image.getSize(); const bitmap = image.toBitmap();
  const bare = (x, y) => {
    const px = Math.max(0, Math.min(size.width - 1, Math.round((x - display.bounds.x) * size.width / display.bounds.width)));
    const py = Math.max(0, Math.min(size.height - 1, Math.round((y - display.bounds.y) * size.height / display.bounds.height)));
    const at = (py * size.width + px) * 4;
    // Captured colours are shifted darker on displays with a colour profile (#336699 reads 8,34,81), so
    // an exact match on #080d12 misses. Near-black is the bare background; the toolbar and pages have lit parts.
    return bitmap[at + 2] <= 24 && bitmap[at + 1] <= 24 && bitmap[at] <= 24;
  };
  const share = (top, bottom) => {
    let hits = 0; let total = 0;
    for (let row = 0; row < 8; row++) {
      for (let column = 1; column <= 40; column++) {
        total++;
        if (bare(bounds.x + bounds.width * column / 41, top + (bottom - top) * row / 7)) hits++;
      }
    }
    return Math.round(hits * 100 / total);
  };
  const toolbarBare = share(bounds.y + 8, bounds.y + 124);
  const pageBare = share(bounds.y + 140, bounds.y + bounds.height - 8);
  // The toolbar's own surface is dark too, so pixels alone cannot separate it reliably; view sizes decide first.
  const verdict = layoutState().wrong ? 'VIEWS-WRONG' : pageBare >= 90 ? 'PAGE-DARK' : 'ok';
  return { toolbarBare, pageBare, verdict };
}

async function repair(state) {
  const applyLayout = () => {
    const { width, height } = shell.window.getContentBounds();
    shell.ui.setBounds({ x: 0, y: 0, width, height });
    tabView()?.setBounds({ x: 0, y: 132, width, height: Math.max(0, height - 132) });
  };
  const nudge = (change) => {
    const { width, height } = shell.window.getContentBounds();
    shell.ui.setBounds({ x: 0, y: 0, width: width + change, height });
    tabView()?.setBounds({ x: 0, y: 132, width: width + change, height: Math.max(0, height - 132) });
  };
  const attempts = [
    ['invalidate both', () => { shell.ui.webContents.invalidate(); tabContents()?.invalidate(); }],
    ['reapply correct view bounds', applyLayout],
    ['view hide and show', () => { const view = tabView(); shell.ui.setVisible(false); view?.setVisible(false); shell.ui.setVisible(true); view?.setVisible(true); }],
    ['view width -1 and back', async () => { nudge(-1); await delay(200); applyLayout(); }],
    ['window width +1 and back', async () => {
      const box = shell.window.getBounds();
      shell.window.setBounds({ ...box, width: box.width + 1 }); await delay(200); shell.window.setBounds(box);
    }],
  ];
  log('REPAIR-START', { state, layout: layoutState(), page: await pageState() });
  for (const [name, run] of attempts) {
    await run();
    await delay(1500);
    const after = await pixels();
    log('repair-step', { name, pixels: after, layout: layoutState(), page: await pageState() });
    if (after.verdict === 'ok') { log('REPAIRED-BY', { name }); return name; }
  }
  log('REPAIRED-BY', { name: 'none' });
  return 'none';
}

let checking = false;
async function check(reason) {
  if (checking || shell.window.isDestroyed()) return 'skipped';
  checking = true;
  try {
    await delay(1500);
    if (!shell.window.isFocused() || shell.window.isMinimized()) { log('check-skipped', { reason }); return 'skipped'; }
    const seen = await pixels();
    log('check', { reason, pixels: seen, layout: layoutState(), page: await pageState() });
    if (seen.verdict !== 'ok') await repair(seen.verdict);
    return seen.verdict;
  } finally { checking = false; }
}

async function main() {
  await app.whenReady();
  installCosmeticIpc(isWebsiteTab);
  const profile = createNormalProfile(HorizonShield.fromLists([{ name: 'Probe', text: '||blank-probe.invalid^' }]), 'persist:blank-real');
  shell = new BrowserShell(ROOT, profile, { state: 'active', lists: [{ title: 'Probe', version: 'probe' }], detail: '' });
  await shell.open();
  const closed = new Promise((resolve) => shell.window.once('closed', resolve));
  log('start', { electron: process.versions.electron, chrome: process.versions.chrome, cycles: CYCLES });
  for (const name of ['resize', 'minimize', 'restore', 'show', 'hide', 'focus', 'blur', 'maximize', 'unmaximize']) {
    shell.window.on(name, () => log(`window-${name}`, { layout: layoutState() }));
  }
  app.on('child-process-gone', (_event, details) => log('child-process-gone', { type: details.type, reason: details.reason }));

  // Catches layout changes that happen with no window event, such as page events while minimized.
  let lastLayout = '';
  const watcher = setInterval(() => {
    if (shell.window.isDestroyed()) return;
    const now = JSON.stringify({ ...layoutState(), focused: undefined });
    if (now !== lastLayout) { lastLayout = now; log('layout-changed', JSON.parse(now)); }
  }, 250);

  await shell.tabs.navigate(shell.tabs.active, SITE);
  await delay(6000);

  if (CYCLES > 0) {
    let wrongAfterRestore = 0; let hiddenAfterRestore = 0; let wrongWhileMinimized = 0;
    let completedCycles = 0; let captureErrors = 0;
    try {
      for (let cycle = 1; cycle <= CYCLES && !shell.window.isDestroyed(); cycle++) {
        log('cycle', { cycle });
        shell.window.minimize();
        await delay(AWAY_MS);
        if (shell.window.isDestroyed()) break;
        const away = layoutState();
        if (away.ui[2] === 0 || (away.tab && away.tab[2] === 0)) wrongWhileMinimized++;
        log('before-restore', { layout: away, page: await pageState() });
        if (shell.window.isDestroyed()) break;
        shell.window.restore(); shell.window.focus();
        await delay(1500);
        if (shell.window.isDestroyed()) break;
        const back = layoutState(); const page = await pageState();
        if (shell.window.isDestroyed()) break;
        // Pixel brightness is diagnostic: legitimate dark content must not fail a cycle.
        // A thrown capture error means that observation could not be collected.
        let captured;
        try { captured = await pixels(); }
        catch (error) { captureErrors++; captured = { verdict: 'CAPTURE-ERROR', message: String(error) }; }
        if (shell.window.isDestroyed()) break;
        log('after-restore', { layout: back, page, pixels: captured });
        if (back.wrong) wrongAfterRestore++;
        if (!page.uiPage.startsWith('visible') || !page.tabPage.startsWith('visible')) hiddenAfterRestore++;
        completedCycles++;
      }
    } finally { clearInterval(watcher); }
    const passed = completedCycles === CYCLES && wrongWhileMinimized === 0 && wrongAfterRestore === 0
      && hiddenAfterRestore === 0 && captureErrors === 0;
    log('summary', { cycles: CYCLES, completedCycles, wrongWhileMinimized, wrongAfterRestore, hiddenAfterRestore, captureErrors, passed });
    app.exit(passed ? 0 : 1);
    return;
  }
  shell.window.on('focus', () => void check('focus').catch((error) => log('check-error', { message: String(error) })));
  await closed;
  clearInterval(watcher);
  log('end');
  app.exit(0);
}

main().catch((error) => { console.error('INSTRUMENT ERROR', error); app.exit(1); });
