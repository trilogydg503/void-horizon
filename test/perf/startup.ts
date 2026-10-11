/**
 * Startup benchmark (plain Node): launches the production entry point with isolated
 * `--user-data-dir` profiles under %TEMP% (never the owner's profile) and an address of the
 * loopback benchmark page. Times are measured from process spawn to what the fixture server
 * receives:
 * - first website request: Shield initialized, trusted UI document loaded (`BrowserShell.open`
 *   awaits it before navigating) and the protected navigation started;
 * - load signal: the page's `load` event fired, so every allowed resource arrived.
 * Two seconds after the load signal, the production process tree's working set and private
 * bytes are read through CIM (`scripts/process-tree-memory.ps1`); a refused query is
 * reported as unavailable, never as a number. Every sample is also a server-verified
 * protection check. Windows are closed normally.
 *
 * "Fresh profile" uses a new empty profile each launch; "reused profile" relaunches one
 * profile after a priming launch, with the saved-tab file removed first so restored dormant
 * tabs do not accumulate. One discarded launch first warms the OS file cache: this is not
 * a cold-boot measurement.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { SESSION_FILE } from '../../src/main/session-restore';
import { PERF_LOADED_PATH } from '../fixtures/perf-page';
import { FixtureServer } from '../fixtures/server';
import { assertProtectedLoad, firstSeen } from './checks';
import { brief, countArgument, environment, summarize, type Summary } from './stats';

const ROOT = path.join(__dirname, '../../..');
const ELECTRON = path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe');
const SAMPLES = countArgument(process.argv, 'samples', 8);
const TEMP = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-perf-startup-'));
let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean, ms = 30000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (predicate()) return; await delay(5); }
  throw new Error(`Timed out: ${stage}`);
}

interface Launched { readonly child: ChildProcess; readonly started: number; exited: boolean; output: string }
function launch(dataDir: string, target: string): Launched {
  const started = performance.now();
  const child = spawn(ELECTRON, [ROOT, `--user-data-dir=${dataDir}`, target], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: false });
  const launched: Launched = { child, started, exited: false, output: '' };
  child.stdout?.on('data', (chunk: Buffer) => { launched.output += chunk.toString(); });
  child.stderr?.on('data', (chunk: Buffer) => { launched.output += chunk.toString(); });
  child.on('exit', () => { launched.exited = true; });
  return launched;
}

/** WM_CLOSE to the process's windows, like clicking the close button; forced only on failure. */
async function closeNormally(launched: Launched): Promise<void> {
  spawnSync('taskkill', ['/PID', String(launched.child.pid)], { stdio: 'ignore' });
  try { await wait(() => launched.exited, 15000); } catch (error: unknown) {
    spawnSync('taskkill', ['/F', '/T', '/PID', String(launched.child.pid)], { stdio: 'ignore' });
    throw error;
  }
}

interface Sample { readonly firstRequestMs: number; readonly loadSignalMs: number; readonly memory: TreeMemory | string }
interface TreeMemory { readonly processes: number; readonly workingSetBytes: number; readonly privateBytes: number }
const MEMORY_SETTLE_MS = 2000;
type MemorySummary =
  | { readonly status: string; readonly afterLoadSettleMs: number; readonly processes: Summary; readonly workingSetMiB: Summary; readonly privateMiB: Summary }
  | { readonly status: string };

/** Production process-tree memory via CIM; a reason string when Windows refuses the query. */
function treeMemory(pid: number): TreeMemory | string {
  const result = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'scripts', 'process-tree-memory.ps1'), '-RootId', String(pid)],
    { encoding: 'utf8', windowsHide: true, timeout: 30000 });
  if (result.status !== 0) return `unavailable: ${(result.stderr || result.error?.message || 'query failed').trim().split('\n')[0]}`;
  const value = JSON.parse(result.stdout) as TreeMemory;
  return Number.isFinite(value.processes) && value.workingSetBytes > 0 ? value : 'unavailable: empty result';
}

async function run(): Promise<void> {
  const fixture = new FixtureServer(); await fixture.start();
  const launchedAll: Launched[] = [];
  const sample = async (dataDir: string, token: string): Promise<Sample> => {
    stage = token;
    const launched = launch(dataDir, `${fixture.origin('site')}/perf.html?t=${token}`); launchedAll.push(launched);
    try {
      await wait(() => firstSeen(fixture, token, PERF_LOADED_PATH) !== undefined || launched.exited);
      if (launched.exited) throw new Error(`App exited before loading: ${launched.output}`);
      assertProtectedLoad(fixture, token, 'balanced');
      const firstRequestMs = firstSeen(fixture, token, '/perf.html')! - launched.started;
      const loadSignalMs = firstSeen(fixture, token, PERF_LOADED_PATH)! - launched.started;
      await delay(MEMORY_SETTLE_MS);
      return { firstRequestMs, loadSignalMs, memory: treeMemory(launched.child.pid!) };
    } finally {
      await closeNormally(launched);
      await delay(1000); // let child processes and file handles wind down between launches
    }
  };
  const fresh = (): string => fs.mkdtempSync(path.join(TEMP, 'profile-'));
  try {
    await sample(fresh(), 'startup-warmup');
    const reused = fresh();
    await sample(reused, 'startup-priming');
    const samples: Record<'freshProfile' | 'reusedProfile', Sample[]> = { freshProfile: [], reusedProfile: [] };
    for (let i = 0; i < SAMPLES; i++) {
      // Alternate so slow drift affects both kinds equally.
      samples.freshProfile.push(await sample(fresh(), `startup-fresh-${i}`));
      fs.rmSync(path.join(reused, SESSION_FILE), { force: true });
      samples.reusedProfile.push(await sample(reused, `startup-reused-${i}`));
    }
    const mib = (bytes: number): number => bytes / 2 ** 20;
    const summaries = Object.fromEntries(Object.entries(samples).map(([kind, list]) => {
      const measured = list.map((s) => s.memory).filter((m): m is TreeMemory => typeof m !== 'string');
      const refused = list.map((s) => s.memory).filter((m): m is string => typeof m === 'string');
      const processTreeMemory: MemorySummary = measured.length === 0 ? { status: refused[0] ?? 'unavailable' } : {
          status: refused.length ? `${refused.length} of ${list.length} queries ${refused[0]}` : 'measured',
          afterLoadSettleMs: MEMORY_SETTLE_MS, processes: summarize(measured.map((m) => m.processes), 0),
          workingSetMiB: summarize(measured.map((m) => mib(m.workingSetBytes)), 1), privateMiB: summarize(measured.map((m) => mib(m.privateBytes)), 1),
        };
      return [kind, {
        firstRequestMs: summarize(list.map((s) => s.firstRequestMs), 1), loadSignalMs: summarize(list.map((s) => s.loadSignalMs), 1), processTreeMemory,
      }];
    }));
    for (const [kind, summary] of Object.entries(summaries)) {
      console.log(`PERF [startup] ${kind}: spawn→first website request ${brief(summary.firstRequestMs, 'ms')}`);
      console.log(`PERF [startup] ${kind}: spawn→page load signal ${brief(summary.loadSignalMs, 'ms')}`);
      const memory = summary.processTreeMemory;
      if ('workingSetMiB' in memory) console.log(`PERF [startup] ${kind}: process tree ${memory.processes.p50} proc, working set ${brief(memory.workingSetMiB, 'MiB')}, private p50 ${memory.privateMiB.p50} MiB`);
      else console.log(`NOT MEASURED [startup] ${kind}: process-tree memory ${memory.status}`);
    }
    console.log('PASS [perf-startup] every launch blocked the bundled-list requests at the server and loaded all allowed resources');
    const report = {
      schema: 1, benchmark: 'startup', generatedAt: new Date().toISOString(), environment: environment(ROOT),
      method: {
        entry: 'production out/src/main/main.js via electron.exe, isolated --user-data-dir, explicit address', samplesPerKind: SAMPLES,
        discardedLaunches: ['OS file-cache warm-up (fresh profile)', 'reused-profile priming'],
        coldBoot: 'not measured; the OS file cache is warm', closing: 'normal WM_CLOSE between launches',
      },
      results: summaries,
      rawMs: Object.fromEntries(Object.entries(samples).map(([kind, list]) => [kind, list.map((s) =>
        ({ firstRequest: Number(s.firstRequestMs.toFixed(1)), loadSignal: Number(s.loadSignalMs.toFixed(1)) }))])),
    };
    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'test-results/perf-startup-results.json'), JSON.stringify(report, null, 2));
    console.log('Perf startup summary: results written to test-results\\perf-startup-results.json');
  } finally {
    for (const item of launchedAll) if (!item.exited) spawnSync('taskkill', ['/F', '/T', '/PID', String(item.child.pid)], { stdio: 'ignore' });
    await fixture.stop();
  }
}

const timer = setTimeout(() => { console.error(`FAIL [perf-startup] timeout: ${stage}`); process.exit(1); }, 10 * 60 * 1000);
void run().then(() => { clearTimeout(timer); process.exit(0); }).catch((error: unknown) => { console.error(`FAIL [perf-startup] ${stage}`, error); process.exit(1); });
