/**
 * BUG-058 listener probe: which sockets does the browser itself open? Fresh TEMP
 * profile, loopback-only fixture, no app bridge. Snapshots TCP listeners and UDP
 * endpoints of the browser's process tree on an idle page. --expect-clean asserts
 * the idle browser exposes nothing beyond loopback.
 *
 * --webrtc adds a page that gathers WebRTC ICE candidates. Chromium then binds UDP
 * on 0.0.0.0/::, which can raise the Windows Firewall prompt for an executable with
 * no rule, so that phase is an explicit diagnostic and never part of `npm test`.
 * With --expect-clean it asserts no non-loopback TCP listener and only mDNS-named
 * host candidates. No owner profile, firewall setting or rule is touched.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { addressScope, exposed, redactEndpoint, type Endpoint } from './classify';

const ROOT = path.join(__dirname, '../../..');
const packaged = process.argv.find((arg) => arg.startsWith('--packaged-exe='))?.slice(15);
const expectClean = process.argv.includes('--expect-clean');
const withWebrtc = process.argv.includes('--webrtc');
const executable = packaged ?? path.join(ROOT, 'node_modules/electron/dist/electron.exe');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-sockets-'));
const reportFile = path.join(ROOT, 'test-results', packaged ? 'sockets-packaged.json' : 'sockets-source.json');
const checks: string[] = [];
const snapshots: { phase: string; processes: number; endpoints: Endpoint[] }[] = [];
const observed = new Map<string, { candidates: number; mdns: number; ip: number; state: string }>();
const children: { label: string; child: ChildProcess; exited: boolean; closed: boolean; exitCode: number | null }[] = [];
let stage = 'setup';
let origin = '';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean, ms = 20000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (predicate()) return; await delay(25); }
  throw new Error(`Timed out: ${stage}`);
}
function pass(name: string): void { checks.push(name); console.log(`PASS [sockets] ${name}`); }

function launch(label: string, target: string): (typeof children)[number] {
  const args = [...(packaged ? [] : [ROOT]), `--user-data-dir=${data}`, target];
  const child = spawn(executable, args, { stdio: 'ignore', windowsHide: true });
  const item = { label, child, exited: false, closed: false, exitCode: null as number | null };
  children.push(item);
  child.on('exit', (code) => { item.exited = true; item.exitCode = code; });
  child.on('close', () => { item.closed = true; });
  child.on('error', () => { item.exited = true; item.closed = true; });
  return item;
}
function powershell(script: string, ...args: string[]): { status: number | null; output: string } {
  const result = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, script), ...args],
    { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  return { status: result.status, output: (result.stdout + result.stderr).trim().slice(0, 65536) };
}
function snapshot(phase: string, rootId: number): Endpoint[] {
  const result = powershell('test/sockets/endpoints.ps1', '-RootId', String(rootId));
  assert.equal(result.status, 0, result.output.slice(0, 2048));
  const parsed = JSON.parse(result.output) as { processes: number; endpoints: Endpoint[] | Endpoint | null };
  const endpoints = parsed.endpoints === null ? [] : Array.isArray(parsed.endpoints) ? parsed.endpoints : [parsed.endpoints];
  snapshots.push({ phase, processes: parsed.processes, endpoints });
  console.log(`[sockets] ${phase}: ${parsed.processes} processes, ${endpoints.length} endpoints, ${exposed(endpoints).length} not loopback`);
  return endpoints;
}
const wildcard = (endpoints: Endpoint[]): Endpoint[] => endpoints.filter((e) => addressScope(e.address) === 'wildcard');
const exposedTcp = (endpoints: Endpoint[]): Endpoint[] => exposed(endpoints).filter((e) => e.protocol === 'tcp');

const server = http.createServer((req, res) => {
  const address = new URL(req.url ?? '/', 'http://site.localhost');
  const token = address.searchParams.get('t') ?? '';
  res.setHeader('Cache-Control', 'no-store');
  if (address.pathname === '/idle.html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><title>VOID socket fixture</title><p>Idle fixture. No media starts.</p>
<script>addEventListener('load', () => fetch('/observed?t=${encodeURIComponent(token)}&state=loaded'));</script>`);
  } else if (address.pathname === '/webrtc.html') {
    // Data channel only: no camera/microphone request. Only candidate kinds/counts are reported.
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><title>VOID socket fixture</title><p>WebRTC ICE fixture. No media starts.</p>
<script>
const seen = [];
let sent = false;
window.probePeer = new RTCPeerConnection();
probePeer.createDataChannel('probe');
const send = (state) => {
  if (sent) return; sent = true;
  const mdns = seen.filter((c) => /\\s[0-9a-f-]+\\.local\\s/i.test(c)).length;
  fetch('/observed?t=${encodeURIComponent(token)}&state=' + state + '&candidates=' + seen.length + '&mdns=' + mdns + '&ip=' + (seen.length - mdns));
};
probePeer.onicecandidate = (event) => { if (event.candidate) { if (event.candidate.candidate) seen.push(event.candidate.candidate); } else send('complete'); };
probePeer.createOffer().then((offer) => probePeer.setLocalDescription(offer)).catch(() => send('error'));
setTimeout(() => send('timeout'), 8000);
</script>`);
  } else if (address.pathname === '/observed') {
    observed.set(token, { state: address.searchParams.get('state') ?? '', candidates: Number(address.searchParams.get('candidates') ?? 0),
      mdns: Number(address.searchParams.get('mdns') ?? 0), ip: Number(address.searchParams.get('ip') ?? 0) });
    res.end('ok');
  } else { res.statusCode = 404; res.end(); }
});

function redact(text: string): string {
  for (const [source, replacement] of [[data, '<fixture-profile>'], [ROOT, '<repo>'], [os.homedir(), '<user-home>']]) text = text.split(source!).join(replacement);
  return text;
}
function writeReport(error?: unknown): void {
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, JSON.stringify({ schema: 1, generatedAt: new Date().toISOString(),
    entry: packaged ? 'production package' : 'production source entry', executable: redact(executable),
    environment: { platform: os.platform(), release: os.release(), node: process.version },
    stage, checks, outcome: error ? 'failed' : 'passed', error: error ? redact(error instanceof Error ? error.message : 'Unknown probe failure') : undefined,
    pages: Object.fromEntries(observed),
    snapshots: snapshots.map((item) => ({ phase: item.phase, processes: item.processes, endpoints: item.endpoints.map(redactEndpoint) })),
    limits: ['Socket tables are point-in-time snapshots of the fixture browser tree, not a packet trace.',
      'Interface addresses are redacted to scope; ports are kept.', 'No firewall rule or setting is read or changed by this probe.',
      'Real sites may use other features (media, Cast-like discovery) not exercised here.'] }, null, 2));
  console.log(`Socket probe: ${checks.length} PASS; report ${path.relative(ROOT, reportFile)}`);
}

async function run(): Promise<void> {
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  origin = `http://site.localhost:${(server.address() as AddressInfo).port}`;
  try {
    stage = 'idle page';
    const primary = launch('primary', `${origin}/idle.html?t=idle`);
    await wait(() => observed.has('idle') || primary.exited);
    assert.equal(primary.exited, false, 'browser exited before the idle page loaded');
    await delay(3000);
    const idle = snapshot('idle', primary.child.pid!);
    if (expectClean) {
      assert.deepEqual(exposed(idle).map(redactEndpoint), [], 'idle browser exposes a socket beyond loopback');
      pass('idle browser binds no wildcard or interface socket');
    }

    if (withWebrtc) await webrtcPhase(primary.child.pid!);

    stage = 'normal close';
    const close = powershell('test/startup-cache/close-window.ps1', '-RootId', String(primary.child.pid));
    assert.equal(close.status, 0, close.output);
    await wait(() => primary.closed, 15000);
    assert.equal(primary.exitCode, 0);
    pass('fixture browser closes normally');
  } finally {
    for (const item of children) {
      if (!item.exited && item.child.pid !== undefined) spawnSync('taskkill', ['/F', '/T', '/PID', String(item.child.pid)], { stdio: 'ignore', windowsHide: true, timeout: 10000 });
    }
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

async function webrtcPhase(rootId: number): Promise<void> {
  stage = 'WebRTC ICE page';
  const forward = launch('forward', `${origin}/webrtc.html?t=webrtc`);
  await wait(() => forward.closed);
  await wait(() => observed.has('webrtc'), 20000);
  const webrtc = snapshot('webrtc', rootId);
  const page = observed.get('webrtc')!;
  console.log(`[sockets] ICE gathering ${page.state}: ${page.candidates} candidates (${page.mdns} mDNS-named, ${page.ip} other)`);
  // Chromium's ICE gathering binds UDP on 0.0.0.0/:: for the page (same as Chrome/Brave
  // defaults); recorded, not failed. The page must not see a raw local address, and
  // nothing may listen for TCP beyond loopback.
  console.log(`[sockets] WebRTC wildcard UDP binds: ${wildcard(webrtc).filter((e) => e.protocol === 'udp').length}`);
  if (expectClean) {
    assert.deepEqual(exposedTcp(webrtc).map(redactEndpoint), [], 'WebRTC page made the browser listen for TCP beyond loopback');
    assert.equal(page.ip, 0, 'a permissionless page received a raw local-address ICE candidate');
    pass('permissionless WebRTC: no non-loopback TCP listener and only mDNS-named host candidates');
  }
}

const timer = setTimeout(() => {
  for (const item of children) if (!item.exited && item.child.pid !== undefined) spawnSync('taskkill', ['/F', '/T', '/PID', String(item.child.pid)], { stdio: 'ignore', windowsHide: true });
  writeReport(new Error(`Probe timeout during ${stage}`)); process.exit(1);
}, 120000);
void run().then(() => { clearTimeout(timer); writeReport(); }).catch((error: unknown) => {
  clearTimeout(timer); writeReport(error); console.error(`FAIL [sockets] ${stage}:`, error); process.exitCode = 1;
});
