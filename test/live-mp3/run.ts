/**
 * BUG-159 standing check: does this Electron start a live MP3 radio stream promptly?
 *
 * Chromium 161.0.8200.0+ waits until ~60 s of audio has been read before a live MP3 stream
 * (no Content-Length) plays: upstream electron/electron#56431, issues.chromium.org/issues/599011115.
 * This runs the Electron Fiddle in ./fiddle, the same test case filed upstream, on the pinned
 * runtime (or `--electron=<electron.exe>` to try a candidate before bumping). The window is
 * hidden and muted, the profile is a fresh TEMP folder that is deleted afterwards, and the stream
 * is served on 127.0.0.1 only. A FAIL blocks the Electron upgrade: keep the current runtime.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.join(__dirname, '../../..');
const FIDDLE = path.join(ROOT, 'test/live-mp3/fiddle');
const LIMIT_SECONDS = 10; // good runtimes reach loadedmetadata after ~2 s of audio; affected ones after ~61 s
const DEADLINE_MS = 30000; // stop waiting well before 60 s: an affected runtime fails in 30 s, not 65 s

const args = process.argv.slice(2);
for (const arg of args) if (!/^--electron=.+\.exe$/i.test(arg)) throw new Error(`Invalid option: ${arg}`);
const candidate = args[0]?.slice('--electron='.length);
const executable = candidate ?? path.join(ROOT, 'node_modules/electron/dist/electron.exe');
const checks: { name: string; status: 'PASS' | 'FAIL'; detail?: string }[] = [];

function check(name: string, ok: boolean, detail?: string): void {
  checks.push({ name, status: ok ? 'PASS' : 'FAIL', ...(detail === undefined ? {} : { detail }) });
  console.log(`${ok ? 'PASS' : 'FAIL'} [live-mp3] ${name}${detail === undefined ? '' : `: ${detail}`}`);
}

async function runFiddle(data: string): Promise<{ lines: string[]; timedOut: boolean; code: number | null }> {
  const lines: string[] = [];
  const child = spawn(executable, [FIDDLE, '--hide', `--user-data-dir=${data}`],
    { cwd: ROOT, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let buffer = '';
  const take = (chunk: Buffer): void => {
    buffer += chunk.toString('utf8');
    const parts = buffer.split(/\r?\n/);
    buffer = parts.pop() ?? '';
    for (const line of parts) if (line.trim()) { lines.push(line); console.log(`[fiddle] ${line}`); }
  };
  child.stdout.on('data', take);
  child.stderr.on('data', take);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    // Only this fiddle's own process tree; never kill by image name.
    if (child.pid !== undefined) spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  }, DEADLINE_MS);
  const code = await new Promise<number | null>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  }).finally(() => clearTimeout(timer));
  if (buffer.trim()) lines.push(buffer);
  return { lines, timedOut, code };
}

async function main(): Promise<void> {
  if (process.platform !== 'win32') throw new Error('Run this check on Windows 11');
  if (!fs.existsSync(executable)) throw new Error(`Electron executable not found: ${executable}`);
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-live-mp3-'));
  let run: Awaited<ReturnType<typeof runFiddle>>;
  try { run = await runFiddle(data); }
  finally { fs.rmSync(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
  const output = run.lines.join('\n');

  const runtime = /^Electron (\S+) \/ Chromium (\S+)$/m.exec(output);
  check('fiddle started on the runtime under test', runtime !== null,
    runtime ? `Electron ${runtime[1]} / Chromium ${runtime[2]}` : 'no version line');
  const result = /RESULT loadedmetadata ([\d.]+) s after the stream request, after ([\d.]+) s of audio sent/.exec(output);
  const seconds = result ? Number(result[1]) : undefined;
  const audio = result ? Number(result[2]) : undefined;
  check(`live MP3 stream reaches loadedmetadata within ${LIMIT_SECONDS} s of audio (BUG-159)`,
    seconds !== undefined && audio !== undefined && seconds <= LIMIT_SECONDS && audio <= LIMIT_SECONDS,
    result ? `${seconds} s after the stream request, ${audio} s of audio sent`
      : `no loadedmetadata after ${DEADLINE_MS / 1000} s${run.timedOut ? ' (stopped)' : ''}`);
  check('media clock advances 3 s (audio actually plays)', / playing for 3 s /.test(output));

  const passed = checks.filter(item => item.status === 'PASS').length;
  const failed = checks.length - passed;
  const report = { schema: 1, generatedAt: new Date().toISOString(), bug: 'BUG-159',
    upstream: ['https://github.com/electron/electron/issues/56431', 'https://issues.chromium.org/issues/599011115'],
    executable: candidate === undefined ? 'node_modules/electron (pinned)' : 'candidate (--electron)',
    electron: runtime?.[1] ?? null, chromium: runtime?.[2] ?? null, limitSeconds: LIMIT_SECONDS,
    loadedmetadataSeconds: seconds ?? null, audioSentSeconds: audio ?? null, timedOut: run.timedOut, exitCode: run.code,
    checks, output: run.lines };
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results', candidate === undefined ? 'live-mp3.json' : 'live-mp3-candidate.json'),
    JSON.stringify(report, null, 2));
  if (failed > 0) {
    console.log('BUG-159: this Electron runtime carries the upstream live-MP3 start delay (electron/electron#56431,');
    console.log('crbug 599011115). Live radio would wait about a minute. The Electron upgrade is BLOCKED: keep the');
    console.log('current runtime until a fixed release passes this check.');
  }
  console.log(`Live MP3 summary: ${passed} PASS${failed ? `, ${failed} FAIL` : ''}`);
  if (failed > 0) process.exitCode = 1;
}

void main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
