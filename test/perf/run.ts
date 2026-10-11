/**
 * Runtime benchmark (Electron): a real BrowserShell with normal-profile stores in a fresh
 * %TEMP% profile, Horizon Shield from the production `initializeShield` with the bundled
 * lists, and the loopback fixture server. Measures Shield initialization, per-request engine
 * decisions, protected page loads (Balanced/Strict × inspector closed/capturing/paused), tab
 * activation round trips and aggregate process memory.
 *
 * Every timed page load is also a server-verified protection check, and an audio tab started
 * at the beginning must still be playing the same document at the end (Audio is King).
 * Numbers are local measurements for this machine and build, not pass/fail budgets.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { app, type WebContents } from 'electron';
import { BookmarkStore } from '../../src/main/bookmarks';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { HistoryStore } from '../../src/main/history';
import { PreferenceStore } from '../../src/main/preferences';
import { createNormalProfile } from '../../src/main/profiles';
import { SessionStore } from '../../src/main/session-restore';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import type { HorizonShield } from '../../src/main/shield/shield';
import { initializeShield, type ShieldStartup } from '../../src/main/shield/startup';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { ShieldMode } from '../../src/shared/browser';
import { INSPECTOR_CAPACITY } from '../../src/main/shield/inspector';
import { FixtureServer } from '../fixtures/server';
import { PERF_BLOCKED, PERF_BLOCKED_FRAME, PERF_FRAME_IMAGES, PERF_IMAGES, PERF_LOADED_PATH, PERF_SCRIPTS, PERF_STRICT_ONLY } from '../fixtures/perf-page';
import { disableNativeOcclusionForTests } from '../harness';
import { assertProtectedLoad, firstSeen } from './checks';
import { brief, countArgument, environment, summarize, type Summary } from './stats';

const ROOT = path.join(__dirname, '../../..');
const ROUNDS = countArgument(process.argv, 'rounds', 12);
const DECISION_PASSES = countArgument(process.argv, 'decision-passes', 150);
const INIT_SAMPLES = countArgument(process.argv, 'init-samples', 5);
const EXTRA_TABS = 6;
const ACTIVATION_CYCLES = 5;
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-perf-'));
app.setPath('userData', path.join(temporary, 'profile'));
app.on('window-all-closed', () => undefined);
let stage = 'startup';
process.on('uncaughtException', (error) => { console.error(stage, error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, ms = 20000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await predicate()) return; await delay(10); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }

type InspectorSetting = 'closed' | 'capturing' | 'paused';
interface LoadConfig { readonly name: string; readonly mode: ShieldMode; readonly inspector: InspectorSetting }
const CONFIGS: readonly LoadConfig[] = [
  { name: 'balanced-inspector-closed', mode: 'balanced', inspector: 'closed' },
  { name: 'balanced-inspector-capturing', mode: 'balanced', inspector: 'capturing' },
  { name: 'balanced-inspector-paused', mode: 'balanced', inspector: 'paused' },
  { name: 'strict-inspector-closed', mode: 'strict', inspector: 'closed' },
  { name: 'strict-inspector-capturing', mode: 'strict', inspector: 'capturing' },
];
interface LoadSample { readonly loadUrlMs: number; readonly loadSignalMs: number; readonly pageLoadEventMs: number; readonly pageDomContentLoadedMs: number }

/** The fixture page's subresource requests as webRequest details, with the expected decision per mode. */
function decisionCorpus(cdn: string, site: string): { details: Electron.OnBeforeRequestListenerDetails; blocked: Record<ShieldMode, boolean> }[] {
  const entries: [file: string, type: string, source: string, blockedIn: ShieldMode[]][] = [
    ...Array.from({ length: PERF_IMAGES }, (_, i): [string, string, string, ShieldMode[]] => [`/img/photo-${i}.png`, 'image', site, []]),
    ...Array.from({ length: PERF_SCRIPTS }, (_, i): [string, string, string, ShieldMode[]] => [`/lib/module-${i}.js`, 'script', site, []]),
    ['/perf-frame.html', 'subFrame', site, []],
    ...Array.from({ length: PERF_FRAME_IMAGES }, (_, i): [string, string, string, ShieldMode[]] => [`/img/frame-${i}.png`, 'image', cdn, []]),
    ...PERF_BLOCKED.map((file): [string, string, string, ShieldMode[]] =>
      [file, file.endsWith('.js') ? 'script' : 'image', (PERF_BLOCKED_FRAME as readonly string[]).includes(file) ? cdn : site, ['balanced', 'strict']]),
    [PERF_STRICT_ONLY, 'script', site, ['strict']],
  ];
  return entries.map(([file, type, source, blockedIn], id) => ({
    details: { id, url: `${cdn}${file}?t=decide`, method: 'GET', resourceType: type, referrer: '', timestamp: 0, webContentsId: 1,
      initiatorOrigin: source, frame: null, uploadData: [] } as unknown as Electron.OnBeforeRequestListenerDetails,
    blocked: { balanced: blockedIn.includes('balanced'), strict: blockedIn.includes('strict') },
  }));
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const site = fixture.origin('site'), cdn = fixture.origin('cdn');

  stage = 'Shield initialization';
  // Production startup path with bundled lists only (no downloaded cache), so list versions are fixed.
  const initMs: number[] = [];
  let startup: ShieldStartup | undefined;
  for (let i = 0; i < INIT_SAMPLES; i++) {
    const start = performance.now();
    startup = await initializeShield(ROOT, () => false);
    initMs.push(performance.now() - start);
  }
  assert.ok(startup && startup.status.state === 'active' && startup.strict, 'bundled Balanced and Strict engines load');
  console.log(`PERF [init] bundled Balanced+Strict engines: ${brief(summarize(initMs, 1), 'ms')}`);

  stage = 'engine decisions';
  const engines: Record<ShieldMode, HorizonShield> = { balanced: startup.shield, strict: startup.strict.shield };
  const corpus = decisionCorpus(cdn, site);
  for (const mode of ['balanced', 'strict'] as const)
    for (const entry of corpus) assert.equal(engines[mode].decide(entry.details).action === 'block', entry.blocked[mode], `${mode} ${entry.details.url}`);
  const timerNs: number[] = [];
  for (let i = 0; i < 20000; i++) { const a = process.hrtime.bigint(); timerNs.push(Number(process.hrtime.bigint() - a)); }
  const decisionUs: Record<ShieldMode, number[]> = { balanced: [], strict: [] };
  for (let pass = 0; pass < DECISION_PASSES + 20; pass++) {
    for (const mode of pass % 2 ? ['strict', 'balanced'] as const : ['balanced', 'strict'] as const) {
      for (const { details } of corpus) {
        const a = process.hrtime.bigint(); engines[mode].decide(details); const elapsed = process.hrtime.bigint() - a;
        if (pass >= 20) decisionUs[mode].push(Number(elapsed) / 1000); // first 20 passes are JIT warm-up
      }
    }
  }
  const decisions = { corpusSize: corpus.length, passes: DECISION_PASSES, warmupPasses: 20,
    timerOverheadUs: summarize(timerNs.map((ns) => ns / 1000)),
    balancedUs: summarize(decisionUs.balanced), strictUs: summarize(decisionUs.strict) };
  console.log(`PERF [decide] Balanced: ${brief(decisions.balancedUs, 'µs')}; Strict: ${brief(decisions.strictUs, 'µs')}; timer ${decisions.timerOverheadUs.p50} µs`);

  stage = 'shell';
  const userData = app.getPath('userData');
  const preferences = PreferenceStore.open(userData);
  const library = { bookmarks: BookmarkStore.open(userData), history: HistoryStore.open(userData) };
  const profile = createNormalProfile(startup.shield, 'persist:perf');
  profile.pipeline.configureModes(startup.status, startup.strict);
  const shell = new BrowserShell(ROOT, profile, startup.status, preferences, undefined, library, SessionStore.open(userData));
  const ui = shell.ui.webContents;
  try {
    await shell.open(`${site}/media.html?t=perf-audio`); shell.window.show();
    const audioTab = shell.tabs.active!;
    await wait(() => !audioTab.contents.isLoading());
    await audioTab.contents.executeJavaScript("document.getElementById('a').play()", true);
    await wait(() => audioTab.contents.isCurrentlyAudible());
    await evaluate(audioTab.contents, 'window.benchMarker = 4242');
    await shell.command({ action: 'new-tab' });
    const benchTab = shell.tabs.active!;

    const configure = async (config: LoadConfig): Promise<void> => {
      // Closing the panel purges capture, so every sample starts from the same inspector state.
      await shell.command({ action: 'shield-panel', open: false });
      if (profile.pipeline.protectionStatus?.mode !== config.mode) await shell.command({ action: 'shield-mode', mode: config.mode });
      if (config.inspector !== 'closed') {
        await shell.command({ action: 'shield-panel', open: true }); await shell.command({ action: 'inspector-open', open: true });
        if (config.inspector === 'paused') await shell.command({ action: 'inspector-pause', paused: true });
      }
      const inspector = shell.state().inspector;
      assert.equal(inspector.open, config.inspector !== 'closed'); assert.equal(inspector.paused, config.inspector === 'paused');
      assert.equal(inspector.entries.length, 0);
    };
    // TabManager.navigate is the address bar's protected path minus address parsing; the
    // `navigate` command would close the Shield panel and with it the inspector being measured.
    const load = async (tab: Tab, config: LoadConfig, token: string): Promise<LoadSample> => {
      const start = performance.now();
      await shell.tabs.navigate(tab, `${site}/perf.html?t=${token}`);
      const loadUrlMs = performance.now() - start;
      await wait(() => firstSeen(fixture, token, PERF_LOADED_PATH) !== undefined);
      const loadSignalMs = firstSeen(fixture, token, PERF_LOADED_PATH)! - start;
      const timing = await evaluate<{ load: number; dcl: number }>(tab.contents,
        "(() => { const n = performance.getEntriesByType('navigation')[0]; return { load: n.loadEventStart, dcl: n.domContentLoadedEventEnd }; })()");
      assertProtectedLoad(fixture, token, config.mode);
      const expectedBlocked = PERF_BLOCKED.length + (config.mode === 'strict' ? 1 : 0);
      await wait(() => shell.state().tabs.find((item) => item.id === tab.id)?.blocked === expectedBlocked);
      const inspector = shell.state().inspector;
      if (config.inspector === 'closed') assert.equal(inspector.entries.length, 0);
      else if (config.inspector === 'paused') assert.equal(inspector.entries.length, 0);
      else {
        assert.ok(inspector.entries.length > 0 && inspector.entries.length <= INSPECTOR_CAPACITY);
        assert.ok(inspector.entries.some((entry) => entry.action === 'block'));
      }
      return { loadUrlMs, loadSignalMs, pageLoadEventMs: timing.load, pageDomContentLoadedMs: timing.dcl };
    };

    stage = 'page loads';
    for (const [index, config] of CONFIGS.entries()) { await configure(config); await load(benchTab, config, `perf-warmup-${index}`); }
    const loads = new Map<string, LoadSample[]>(CONFIGS.map((config) => [config.name, []]));
    for (let round = 0; round < ROUNDS; round++) {
      // Rotate the order each round so drift is spread across configurations.
      for (let i = 0; i < CONFIGS.length; i++) {
        const config = CONFIGS[(round + i) % CONFIGS.length]!;
        await configure(config);
        loads.get(config.name)!.push(await load(benchTab, config, `perf-${config.name}-${round}`));
      }
    }
    const pageLoads: Record<string, Record<keyof LoadSample, Summary>> = {};
    for (const [name, samples] of loads) {
      pageLoads[name] = {
        loadUrlMs: summarize(samples.map((s) => s.loadUrlMs), 1), loadSignalMs: summarize(samples.map((s) => s.loadSignalMs), 1),
        pageLoadEventMs: summarize(samples.map((s) => s.pageLoadEventMs), 1), pageDomContentLoadedMs: summarize(samples.map((s) => s.pageDomContentLoadedMs), 1),
      };
      console.log(`PERF [load] ${name}: navigate→load signal ${brief(pageLoads[name].loadSignalMs, 'ms')}; page load event ${brief(pageLoads[name].pageLoadEventMs, 'ms')}`);
    }
    await configure(CONFIGS[0]!);

    // The Browser (main) process here also holds the harness, the fixture server and engines
    // from the initialization timing loop, so totals are reported with and without it.
    // Production process-tree memory comes from the startup benchmark.
    const memory = async (label: string): Promise<object> => {
      const series = new Map<string, { workingSet: number[]; private: number[]; processes: number }>();
      for (let i = 0; i < 5; i++) {
        const totals = new Map<string, { workingSet: number; private: number; processes: number }>();
        for (const metric of app.getAppMetrics()) {
          for (const key of ['all', metric.type, ...(metric.type === 'Browser' ? [] : ['excluding Browser'])]) {
            const total = totals.get(key) ?? { workingSet: 0, private: 0, processes: 0 };
            total.workingSet += metric.memory.workingSetSize / 1024; total.private += (metric.memory.privateBytes ?? 0) / 1024; total.processes += 1;
            totals.set(key, total);
          }
        }
        for (const [key, total] of totals) {
          const entry = series.get(key) ?? { workingSet: [], private: [], processes: 0 };
          entry.workingSet.push(total.workingSet); entry.private.push(total.private); entry.processes = total.processes;
          series.set(key, entry);
        }
        await delay(500);
      }
      const byType = Object.fromEntries([...series].map(([key, entry]) =>
        [key, { processes: entry.processes, workingSetMiB: summarize(entry.workingSet, 1), privateMiB: summarize(entry.private, 1) }]));
      const snapshot = { label, tabs: shell.tabs.all.length, byType };
      const line = (key: string): string => `${key} ${byType[key]!.processes} proc, working set p50 ${byType[key]!.workingSetMiB.p50} MiB, private p50 ${byType[key]!.privateMiB.p50} MiB`;
      console.log(`PERF [memory] ${label}: ${Object.keys(byType).map(line).join('; ')}`);
      return snapshot;
    };
    stage = 'memory';
    await delay(2000);
    const memorySnapshots = [await memory('2 tabs: playing audio + loaded fixture')];
    const extra: Tab[] = [];
    for (let i = 0; i < EXTRA_TABS; i++) {
      await shell.command({ action: 'new-tab' }); const tab = shell.tabs.active!; extra.push(tab);
      await load(tab, CONFIGS[0]!, `perf-tab-${i}`);
    }
    await delay(2000);
    memorySnapshots.push(await memory(`${2 + EXTRA_TABS} tabs: playing audio + ${1 + EXTRA_TABS} loaded fixtures`));

    stage = 'tab activation';
    const activationMs: number[] = [];
    const order = shell.tabs.all.map((tab) => tab.id);
    for (let cycle = 0; cycle < ACTIVATION_CYCLES; cycle++) {
      for (const id of order) {
        if (shell.tabs.active?.id === id) continue;
        activationMs.push(await evaluate<number>(ui, `(async () => { const start = performance.now(); await window.horizon.command(${JSON.stringify({ action: 'activate', id })}); return performance.now() - start; })()`));
        assert.equal(shell.tabs.active?.id, id);
        await delay(100);
      }
    }
    const activation = summarize(activationMs, 2);
    console.log(`PERF [activate] trusted UI command round trip: ${brief(activation, 'ms')}`);

    stage = 'tab close';
    for (const tab of extra) await shell.command({ action: 'close', id: tab.id });
    await shell.command({ action: 'activate', id: benchTab.id });
    await delay(3000);
    memorySnapshots.push(await memory(`after closing ${EXTRA_TABS} tabs (3 s settle)`));

    stage = 'audio continuity';
    assert.equal(audioTab.contents.isCurrentlyAudible(), true);
    assert.equal(await evaluate(audioTab.contents, 'window.benchMarker'), 4242);
    assert.equal(await evaluate(audioTab.contents, "document.getElementById('a').paused"), false);
    assert.equal(fixture.seen('perf-audio').filter((request) => request.path === '/media.html').length, 1);
    console.log('PASS [perf] every timed load was server-verified as protected; started audio kept playing the same document throughout');

    const report = {
      schema: 1, benchmark: 'runtime', generatedAt: new Date().toISOString(), environment: environment(ROOT),
      lists: { balanced: startup.status.lists, strict: startup.strict.status.lists },
      method: {
        harness: 'Electron main process with test-only occlusion switches; fixture server and harness share the browser process',
        rounds: ROUNDS, configurations: CONFIGS, warmupLoadsPerConfiguration: 1,
        page: { images: PERF_IMAGES, scripts: PERF_SCRIPTS, frameImages: PERF_FRAME_IMAGES, blocked: PERF_BLOCKED.length, strictOnlyBlocked: 1 },
        units: 'ms unless the key says Us (microseconds) or MiB',
      },
      shieldInitializationMs: summarize(initMs, 1), decisions, pageLoads, tabActivationMs: activation, memory: memorySnapshots,
      // Bounded raw samples (rounds × configurations) so outliers can be inspected, not only summarized.
      rawPageLoads: Object.fromEntries([...loads].map(([name, samples]) => [name, samples.map((s) =>
        Object.fromEntries((['loadUrlMs', 'loadSignalMs', 'pageLoadEventMs', 'pageDomContentLoadedMs'] as const)
        .map((key) => [key, Number(s[key].toFixed(1))])))])),
    };
    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'test-results/perf-results.json'), JSON.stringify(report, null, 2));
    console.log('Perf summary: results written to test-results\\perf-results.json');
  } finally {
    shell.window.destroy(); await fixture.stop();
  }
}

const timer = setTimeout(() => { console.error(`FAIL [perf] timeout: ${stage}`); app.exit(1); }, 15 * 60 * 1000);
void run().then(() => { clearTimeout(timer); app.exit(0); }).catch((error: unknown) => { console.error(`FAIL [perf] ${stage}`, error); app.exit(1); });
