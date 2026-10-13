/**
 * BUG-056 production startup probe with a fresh TEMP profile and no app bridge.
 * Diagnostic mode records cache errors; --expect-clean is the source/package
 * regression gate. No owner profile or storage repair.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { StartupOutput } from './output';

const ROOT = path.join(__dirname, '../../..');
const packaged = process.argv.find((arg) => arg.startsWith('--packaged-exe='))?.slice(15);
const expectClean = process.argv.includes('--expect-clean');
const executable = packaged ?? path.join(ROOT, 'node_modules/electron/dist/electron.exe');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-startup-cache-'));
const reportFile = path.join(ROOT, 'test-results', packaged ? 'startup-cache-packaged.json' : 'startup-cache-source.json');
const expectedCookie = 'vh_cache_probe=fixture-persistent';
const expectedStorage = 'fixture-local-storage';
const launches: Launch[] = [];
const checks: string[] = [];
const received = new Map<string, { cookie: string; storage: string; pageCookie: string }>();
const requested = new Map<string, string[]>();
let stage = 'setup';
let origin = '';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean, ms = 20000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (predicate()) return; await delay(25); }
  throw new Error(`Timed out: ${stage}`);
}
function pass(name: string): void { checks.push(name); console.log(`PASS [startup-cache] ${name}`); }

interface Launch {
  label: string; child: ChildProcess; stdout: StartupOutput; stderr: StartupOutput;
  exited: boolean; closed: boolean; exitCode: number | null; spawnError?: string;
  normalClose?: { status: number | null; output: string };
}
function launch(label: string, target?: string): Launch {
  const args = [...(packaged ? [] : [ROOT]), `--user-data-dir=${data}`, ...(target ? [target] : [])];
  const child = spawn(executable, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const item: Launch = { label, child, stdout: new StartupOutput(), stderr: new StartupOutput(), exited: false, closed: false, exitCode: null };
  launches.push(item);
  child.stdout?.on('data', (chunk: Buffer) => item.stdout.append(chunk));
  child.stderr?.on('data', (chunk: Buffer) => item.stderr.append(chunk));
  child.on('error', (error) => { item.spawnError = error.message; item.exited = true; });
  child.on('exit', (code) => { item.exited = true; item.exitCode = code; });
  // 'close' also establishes drained stdio; do not lose the last cache errors.
  child.on('close', () => { item.closed = true; });
  return item;
}
function terminate(item: Launch, force: boolean): void {
  if (!item.exited && item.child.pid !== undefined) {
    spawnSync('taskkill', [...(force ? ['/F', '/T'] : []), '/PID', String(item.child.pid)],
      { stdio: 'ignore', windowsHide: true, timeout: 10000 });
  }
}
async function closeNormally(item: Launch): Promise<void> {
  const close = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
    path.join(ROOT, 'test/startup-cache/close-window.ps1'), '-RootId', String(item.child.pid)],
  { encoding: 'utf8', windowsHide: true, timeout: 25000 });
  item.normalClose = { status: close.status, output: (close.stdout + close.stderr).slice(0, 4096) };
  assert.equal(close.status, 0, item.label + ': ' + item.normalClose.output);
  await wait(() => item.closed, 15000);
  assert.equal(item.exitCode, 0, item.stderr.snapshot().text);
}
function url(token: string, seed = false): string { return `${origin}/probe.html?t=${token}${seed ? '&seed=1' : ''}`; }
async function protectedLoad(item: Launch, token: string): Promise<void> {
  stage = `${item.label}: protected page/storage report`;
  await wait(() => received.has(token) || item.exited);
  assert.equal(item.exited, false, item.spawnError ?? item.stderr.snapshot().text);
  const record = received.get(token)!;
  assert.equal(record.storage, expectedStorage, `${token}: local storage survives`);
  assert.equal(record.cookie, expectedCookie, `${token}: persistent cookie reaches server`);
  assert.equal(record.pageCookie, expectedCookie, `${token}: persistent cookie visible to page`);
  assert.ok(requested.get(token)?.includes('/ordinary.js'));
  assert.equal(requested.get(token)?.includes('/ad_header.js'), false, `${token}: cold request blocked`);
}

const server = http.createServer((req, res) => {
  const address = new URL(req.url ?? '/', 'http://site.localhost');
  const token = address.searchParams.get('t') ?? '';
  const paths = requested.get(token) ?? []; paths.push(address.pathname); requested.set(token, paths);
  res.setHeader('Cache-Control', 'no-store');
  if (address.pathname === '/probe.html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><html><head><title>VOID startup cache fixture</title></head><body>
<p>Disposable startup cache fixture. No media starts.</p>
<script>
const token = new URL(location.href).searchParams.get('t');
if (new URL(location.href).searchParams.get('seed') === '1') {
  document.cookie = '${expectedCookie}; Max-Age=86400; Path=/; SameSite=Lax';
  localStorage.setItem('vh-cache-probe', '${expectedStorage}');
}
window.addEventListener('load', () => fetch('/observed?t=' + encodeURIComponent(token)
  + '&storage=' + encodeURIComponent(localStorage.getItem('vh-cache-probe') || '')
  + '&cookie=' + encodeURIComponent(document.cookie)));
</script><script src="/ad_header.js?t=${encodeURIComponent(token)}"></script>
<script src="/ordinary.js?t=${encodeURIComponent(token)}"></script></body></html>`);
  } else if (address.pathname === '/observed') {
    received.set(token, { cookie: req.headers.cookie ?? '', storage: address.searchParams.get('storage') ?? '', pageCookie: address.searchParams.get('cookie') ?? '' });
    res.end('ok');
  } else if (address.pathname === '/ordinary.js' || address.pathname === '/ad_header.js') {
    res.setHeader('Content-Type', 'application/javascript'); res.end('/* fixture script */');
  } else { res.statusCode = 404; res.end(); }
});

/** Record only known cache directory names/size/count, never storage file contents. */
function cacheInventory(): { path: string; present: boolean; files?: number; bytes?: number }[] {
  return ['ShaderCache', 'GrShaderCache', 'GraphiteDawnCache', 'GPUPersistentCache',
    'GPUCache', 'Cache/Cache_Data', 'Code Cache/js', 'Partitions/horizon/GPUCache',
    'Partitions/horizon/Cache/Cache_Data', 'Partitions/horizon/Code Cache/js'].map((relative) => {
    const directory = path.join(data, relative);
    if (!fs.existsSync(directory)) return { path: relative, present: false };
    assert.equal(fs.lstatSync(directory).isSymbolicLink(), false);
    const stats = fs.readdirSync(directory).slice(0, 256).map((name) => fs.lstatSync(path.join(directory, name)));
    return { path: relative, present: true, files: stats.filter((s) => s.isFile()).length,
      bytes: stats.filter((s) => s.isFile()).reduce((sum, s) => sum + s.size, 0) };
  });
}
function redact(text: string): string {
  for (const [source, replacement] of [[data, '<fixture-profile>'], [ROOT, '<repo>'], [os.homedir(), '<user-home>']]) {
    text = text.split(source!).join(replacement);
  }
  return text;
}
function writeReport(error?: unknown): void {
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  const output = launches.map((item) => ({ label: item.label, exitCode: item.exitCode,
    spawnError: item.spawnError && redact(item.spawnError),
    normalClose: item.normalClose && { ...item.normalClose, output: redact(item.normalClose.output) },
    stdout: { ...item.stdout.snapshot(), text: redact(item.stdout.snapshot().text), cacheErrors: item.stdout.snapshot().cacheErrors.map(redact) },
    stderr: { ...item.stderr.snapshot(), text: redact(item.stderr.snapshot().text), cacheErrors: item.stderr.snapshot().cacheErrors.map(redact) } }));
  const errors = output.flatMap((item) => [...item.stdout.cacheErrors, ...item.stderr.cacheErrors]);
  const incomplete = output.some((item) => item.stdout.discardedBytes || item.stderr.discardedBytes);
  fs.writeFileSync(reportFile, JSON.stringify({ schema: 1, generatedAt: new Date().toISOString(),
    entry: packaged ? 'unchanged production package' : 'production source entry', executable: redact(executable),
    environment: { platform: os.platform(), release: os.release(), node: process.version },
    stage, checks, outcome: error ? 'failed' : 'passed', error: error ? redact(error instanceof Error ? error.message : 'Unknown probe failure') : undefined,
    cacheErrorResult: errors.length ? 'observed' : incomplete ? 'inconclusive: truncated output' : 'not observed',
    profile: redact(data), profileRetained: true, cacheInventory: cacheInventory(), launches: output,
    limits: ['No owner profile accessed; no cache/ACL/GPU change.', 'Fixture cookie/local storage are not real-site sign-in acceptance.',
      'Cache inventory is filesystem evidence, not an API path query or file-access trace.', 'No user-started media; separate media suite required.',
      'Overlapping launches share the per-profile lock; no deliberately bypassed lock.'] }, null, 2));
  console.log(`Startup cache probe: ${checks.length} PASS; ${errors.length} captured cache-error lines; report ${path.relative(ROOT, reportFile)}`);
  console.log(`Disposable profile retained: ${data}`);
}

async function run(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject); server.listen(0, '127.0.0.1', resolve);
  });
  origin = `http://site.localhost:${(server.address() as AddressInfo).port}`;
  try {
    const cold = launch('cold', url('cold', true));
    await protectedLoad(cold, 'cold'); await closeNormally(cold);
    pass('cold production launch seeds fixture storage and blocks the first ad request');

    // Start immediately after main-process close/stdout drain; no arbitrary settle delay.
    const immediate = launch('immediate-restart', url('immediate'));
    await protectedLoad(immediate, 'immediate');
    pass('immediate restart preserves server-observed cookie/local storage and Shield');

    stage = 'overlap while primary runs';
    const overlap = launch('overlap-running', url('overlap'));
    await wait(() => overlap.closed); assert.equal(overlap.exitCode, 0);
    await protectedLoad(immediate, 'overlap');
    assert.equal(requested.get('immediate')?.filter((p) => p === '/probe.html').length, 1);
    pass('overlapping launch exits, forwards once, preserves primary storage and does not reload it');
    await closeNormally(immediate); await delay(2000);

    const reused = launch('reused-after-settle', url('reused'));
    await protectedLoad(reused, 'reused'); await closeNormally(reused);
    pass('reused settled profile preserves cookie/local storage and first-request protection');

    // Both start without waiting for UI/Shield readiness; lock winner is not assumed.
    stage = 'simultaneous startup';
    const a = launch('simultaneous-a', url('sim-a'));
    const b = launch('simultaneous-b', url('sim-b'));
    await wait(() => a.closed || b.closed);
    const primary = a.closed ? b : a; const secondary = a.closed ? a : b;
    assert.equal(secondary.exitCode, 0); assert.equal(primary.exited, false);
    await protectedLoad(primary, 'sim-a'); await protectedLoad(primary, 'sim-b');
    await closeNormally(primary);
    pass('simultaneous startup has one primary with both protected addresses and retained storage');

    stage = 'dormant restart';
    const before = [...requested.values()].reduce((sum, values) => sum + values.length, 0);
    const dormant = launch('dormant-restart'); await delay(3000);
    assert.equal(dormant.exited, false, dormant.stderr.snapshot().text);
    assert.equal([...requested.values()].reduce((sum, values) => sum + values.length, 0), before);
    await closeNormally(dormant);
    pass('restart without an address makes zero restored website requests');
    if (expectClean) {
      for (const item of launches) {
        assert.equal(item.closed, true, item.label);
        for (const output of [item.stdout.snapshot(), item.stderr.snapshot()]) {
          assert.equal(output.discardedBytes, 0, item.label + ': incomplete output');
          assert.deepEqual(output.cacheErrors, [], item.label + ': cache collision');
        }
      }
      pass('BUG-056 every primary/secondary exits with complete captured output and no cache errors');
    }
  } finally {
    for (const item of launches) terminate(item, true);
    await Promise.all(launches.map((item) => item.closed ? Promise.resolve() : wait(() => item.closed, 10000)));
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const timer = setTimeout(() => {
  for (const item of launches) terminate(item, true);
  writeReport(new Error(`Probe timeout during ${stage}`)); process.exit(1);
}, 120000);
void run().then(() => { clearTimeout(timer); writeReport(); }).catch((error: unknown) => {
  clearTimeout(timer); writeReport(error); console.error(`FAIL [startup-cache] ${stage}:`, error); process.exitCode = 1;
});
