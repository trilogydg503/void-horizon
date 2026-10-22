/**
 * Pre-release soak and crash-recovery run. Disposable TEMP profile, loopback fixtures.
 *   npm run build
 *   node node_modules/electron/cli.js tools/soak-lifecycle.mjs [label] [cycles]
 *
 * Phase A: repeated tab open -> protected page load -> close while a started audio
 *   tab keeps playing; webContents, listeners, processes and memory are sampled.
 * Phase B: renderer crashes of a background tab, the active tab and finally the
 *   playing tab; the shell must stay responsive, other audio must keep playing,
 *   reload must recover the page, and media must not auto-start after recovery.
 * Memory is reported as observed (Windows working set, all app processes); growth is
 * flagged, not hidden. Exit 0 = all hard checks passed, 2 = a hard check failed.
 */
import console from 'node:console';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { createRequire } from 'node:module';
import { setTimeout, clearTimeout } from 'node:timers';
const require = createRequire(import.meta.url);
const { app, webContents } = require('electron');
const { BrowserShell } = require('../out/src/main/browser-shell.js');
const { applyAppHardening } = require('../out/src/main/hardening.js');
const { createNormalProfile } = require('../out/src/main/profiles.js');
const { HorizonShield } = require('../out/src/main/shield/shield.js');
const { installCosmeticIpc } = require('../out/src/main/shield/cosmetics.js');
const { isWebsiteTab } = require('../out/src/main/tabs.js');
const { registerUiScheme } = require('../out/src/main/ui-protocol.js');
const { FixtureServer, FIXTURE_FILTERS } = require('../out/test/fixtures/server.js');
const { disableNativeOcclusionForTests } = require('../out/test/harness.js');

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-soak-')));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const label = process.argv[2] ?? 'soak';
const cycles = Number(process.argv[3] ?? 300);
const CRASHES = 20;
const timer = setTimeout(() => { console.error(`soak timeout at ${stage}`); finish(true); }, 25 * 60 * 1000);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check, what, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await check()) return; await delay(25); }
  throw new Error(`timed out: ${what}`);
}
let stage = 'startup';
const report = { label, runtime: process.versions, cycles, crashes: CRASHES, samples: [], crashResults: [], checks: [], failures: [] };
const check = (name, ok, detail = '') => { report.checks.push({ name, ok, detail }); if (!ok) report.failures.push(`${name}${detail ? `: ${detail}` : ''}`); console.log(`${ok ? 'PASS' : 'FAIL'} [soak] ${name}${detail ? ` (${detail})` : ''}`); };
const mib = (kib) => Math.round(kib / 1024 * 10) / 10;
function metrics() {
  let workingSet = 0; let privateBytes = 0; let processes = 0; const byType = {};
  for (const metric of app.getAppMetrics()) {
    workingSet += metric.memory.workingSetSize; privateBytes += metric.memory.privateBytes ?? 0; processes++;
    byType[metric.type] = (byType[metric.type] ?? 0) + 1;
  }
  return { workingSetMiB: mib(workingSet), privateMiB: mib(privateBytes), processes, byType, mainHeapMiB: Math.round(process.memoryUsage().heapUsed / 1048576 * 10) / 10 };
}

let shell; let fixture; let finished = false;
async function finish(failed) {
  if (finished) return; finished = true; clearTimeout(timer);
  report.verdict = failed || report.failures.length ? `FAIL: ${report.failures.length} hard check(s)` : 'PASS';
  try { fs.mkdirSync('test-results', { recursive: true }); fs.writeFileSync(`test-results/soak-${label}.json`, JSON.stringify(report, null, 2)); } catch { /* best effort */ }
  console.log(`Soak summary: ${report.verdict}`);
  try { if (shell && !shell.window.isDestroyed()) shell.window.destroy(); await fixture?.stop(); } catch { /* best effort */ }
  app.exit(failed || report.failures.length ? 2 : 0);
}

async function run() {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  fixture = new FixtureServer(); await fixture.start();
  const profile = createNormalProfile(HorizonShield.fromLists([{ name: 'Soak fixture', text: FIXTURE_FILTERS }]), `persist:soak-${process.pid}`);
  shell = new BrowserShell(path.resolve(import.meta.dirname, '..'), profile, { state: 'active', lists: [], detail: 'Soak fixture' });
  await shell.open(); shell.window.setSize(1400, 900); shell.window.show();
  const ui = shell.ui.webContents;

  stage = 'audio sentinel';
  const music = shell.tabs.active;
  await shell.tabs.navigate(music, `${fixture.origin('site')}/media.html?t=soak-audio`);
  await music.contents.executeJavaScript("window.soakTicks = 0; document.querySelector('audio').addEventListener('timeupdate', () => window.soakTicks++); document.querySelector('audio').play()", true);
  await wait(() => music.contents.isCurrentlyAudible(), 'sentinel audible');
  const ticks = () => music.contents.executeJavaScript('window.soakTicks');

  const listenerSnapshot = () => ({
    windowResize: shell.window.listenerCount('resize'), windowClosed: shell.window.listenerCount('closed'),
    uiInput: ui.listenerCount('before-input-event'), uiContextMenu: ui.listenerCount('context-menu'),
    musicListeners: ['did-start-navigation', 'render-process-gone', 'context-menu', 'destroyed'].map((name) => music.contents.listenerCount(name)).join(','),
  });
  const visit = async (token) => {
    await shell.command({ action: 'new-tab' });
    const tab = shell.tabs.active;
    await shell.command({ action: 'navigate', input: `${fixture.origin('site')}/basic.html?t=${token}` });
    await wait(() => !tab.contents.isLoading() && tab.contents.getURL().includes(token), `load ${token}`);
    return tab;
  };

  stage = 'warm-up';
  for (let i = 0; i < 10; i++) { const tab = await visit(`soak-warm-${i}`); await shell.command({ action: 'close', id: tab.id }); }
  await delay(1500);
  const baseline = { contents: webContents.getAllWebContents().length, tabs: shell.tabs.all.length, listeners: listenerSnapshot(), metrics: metrics() };
  report.baseline = baseline;
  console.log(`soak baseline: ${JSON.stringify(baseline)}`);

  stage = 'phase A';
  const started = Date.now(); let leakedContents = 0; const audioTicks = await ticks();
  for (let cycle = 1; cycle <= cycles; cycle++) {
    stage = `phase A cycle ${cycle}`;
    const tab = await visit(`soak-${cycle}`);
    const contents = tab.contents;
    await shell.command({ action: 'close', id: tab.id });
    if (!contents.isDestroyed()) { await delay(200); if (!contents.isDestroyed()) leakedContents++; }
    if (cycle % 50 === 0) {
      await delay(1000);
      const sample = { cycle, seconds: Math.round((Date.now() - started) / 1000), contents: webContents.getAllWebContents().length, tabs: shell.tabs.all.length, listeners: listenerSnapshot(), metrics: metrics(), audible: music.contents.isCurrentlyAudible() };
      report.samples.push(sample);
      console.log(`soak sample ${cycle}: contents=${sample.contents} tabs=${sample.tabs} ws=${sample.metrics.workingSetMiB}MiB proc=${sample.metrics.processes} heap=${sample.metrics.mainHeapMiB}MiB audible=${sample.audible}`);
    }
  }
  const last = report.samples.at(-1);
  check('every closed tab destroyed its webContents', leakedContents === 0, `${leakedContents} not destroyed`);
  check('webContents count returns to baseline', last.contents === baseline.contents, `${baseline.contents} -> ${last.contents}`);
  check('tab count returns to baseline', last.tabs === baseline.tabs, `${baseline.tabs} -> ${last.tabs}`);
  check('window/UI/sentinel listener counts unchanged', JSON.stringify(last.listeners) === JSON.stringify(baseline.listeners), `${JSON.stringify(baseline.listeners)} -> ${JSON.stringify(last.listeners)}`);
  check('process count returns to baseline', last.metrics.processes === baseline.metrics.processes, `${baseline.metrics.processes} -> ${last.metrics.processes}`);
  const blocked = fixture.seen('soak-1', 'ads').length + fixture.seen(`soak-${cycles}`, 'ads').length + fixture.seen(`soak-${cycles}`, 'tracker').length;
  check('Shield still blocks first-request ads/trackers at the end of the soak', blocked === 0 && fixture.seen(`soak-${cycles}`, 'cdn').length > 0, `blocked-host requests seen=${blocked}`);
  check('started audio kept playing through the soak', music.contents.isCurrentlyAudible() && await ticks() > audioTicks);
  const first = report.samples[0].metrics.workingSetMiB; const growth = Math.round((last.metrics.workingSetMiB - first) / first * 1000) / 10;
  report.memoryGrowthPercent = growth;
  console.log(`soak memory: working set ${first} -> ${last.metrics.workingSetMiB} MiB (${growth}% from first sample), main heap ${report.samples[0].metrics.mainHeapMiB} -> ${last.metrics.mainHeapMiB} MiB`);

  stage = 'phase B';
  const shownText = () => ui.executeJavaScript("({ security: document.getElementById('security').textContent, message: document.getElementById('message').textContent, tab: document.querySelector('.tab[aria-selected=true] button').textContent })");
  for (let index = 1; index <= CRASHES; index++) {
    stage = `phase B crash ${index}`;
    const background = index % 2 === 1;
    const token = `soak-crash-${index}`;
    const victim = await visit(token);
    if (background) await shell.command({ action: 'activate', id: music.id });
    let gone; victim.contents.once('render-process-gone', (_event, details) => { gone = details.reason; });
    victim.contents.forcefullyCrashRenderer();
    await wait(() => gone !== undefined, 'render-process-gone');
    const responsive = await shell.command({ action: 'state' }).then(() => true, () => false);
    const audibleDuring = music.contents.isCurrentlyAudible();
    if (background) await shell.command({ action: 'activate', id: victim.id });
    const crashedUi = await shownText();
    const before = fixture.seen(token, 'site').length;
    await shell.command({ action: 'reload' });
    await wait(() => fixture.seen(token, 'site').length > before && !victim.contents.isLoading() && !victim.contents.isCrashed(), 'reload after crash');
    const alive = await victim.contents.executeJavaScript('1 + 1').then((value) => value === 2, () => false);
    await shell.command({ action: 'close', id: victim.id });
    const result = { index, background, reason: gone, responsive, audibleDuring, recovered: alive, crashedUi };
    report.crashResults.push(result);
    if (!responsive || !audibleDuring || !alive) report.failures.push(`crash ${index}: ${JSON.stringify(result)}`);
  }
  check(`${CRASHES} renderer crashes (background and active): shell responsive, other audio continues, reload recovers`, report.crashResults.every((r) => r.responsive && r.audibleDuring && r.recovered));
  report.crashedTabUi = report.crashResults.slice(0, 2).map((r) => r.crashedUi);
  // BUG-094: every crashed tab explains itself before Reload.
  check('every crashed tab showed Crashed and Reload guidance', report.crashResults.every((r) => r.crashedUi.message.includes('stopped working')
    && r.crashedUi.tab.startsWith('Crashed · ') && r.crashedUi.security === 'Page stopped working'));

  stage = 'crash the playing tab';
  let musicGone; music.contents.once('render-process-gone', (_event, details) => { musicGone = details.reason; });
  await shell.command({ action: 'activate', id: music.id });
  music.contents.forcefullyCrashRenderer();
  await wait(() => musicGone !== undefined, 'music crash');
  await wait(() => !music.contents.isCurrentlyAudible(), 'crashed audio stops', 5000).then(() => check('a crashed playing tab goes silent (no ghost audio)', true), () => check('a crashed playing tab goes silent (no ghost audio)', false));
  await shell.command({ action: 'reload' });
  await wait(() => !music.contents.isLoading() && !music.contents.isCrashed(), 'music reload');
  await delay(800);
  const paused = await music.contents.executeJavaScript("document.querySelector('audio').paused");
  check('after recovery the page does not auto-start media', paused === true && !music.contents.isCurrentlyAudible());

  stage = 'final';
  await delay(1000);
  report.final = { contents: webContents.getAllWebContents().length, tabs: shell.tabs.all.length, listeners: listenerSnapshot(), metrics: metrics() };
  check('after crashes, webContents/tabs/listeners return to baseline', report.final.contents === baseline.contents && report.final.tabs === baseline.tabs
    && JSON.stringify(report.final.listeners) === JSON.stringify(baseline.listeners), JSON.stringify({ contents: report.final.contents, tabs: report.final.tabs, listeners: report.final.listeners }));
  await finish(false);
}
void run().catch((error) => { console.error(`soak failure at ${stage}:`, error); report.failures.push(`exception at ${stage}: ${error?.message ?? error}`); void finish(true); });
