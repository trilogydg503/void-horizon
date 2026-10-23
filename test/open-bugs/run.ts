/** Serial, fail-visible open-bug gates. Never uses an owner profile or stale result JSON. */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { options, plan, remaining, type Gate } from './plan';

const ROOT = path.join(__dirname, '../../..');
const { repeat, label } = options(process.argv.slice(2));
const destination = fs.mkdtempSync(path.join(ROOT, 'test-results/open-bugs-'));
const electron = path.join(ROOT, 'node_modules/electron/dist/electron.exe');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { devDependencies: { electron: string } };
const entries: { gate: string; bugs: string[]; status: 'PASS' | 'FAIL'; seconds: number; log: string; error?: string }[] = [];
function redact(value: string): string {
  return value.split(ROOT).join('<repo>').split(process.env.USERPROFILE ?? '\0').join('<user-home>');
}
async function run(gate: Gate): Promise<void> {
  const logFile = path.join(destination, `${gate.id}.log`);
  const log = fs.openSync(logFile, 'wx');
  const started = Date.now();
  console.log(`RUN ${gate.id}${gate.bugs.length ? ` (${gate.bugs.join(', ')})` : ''}`);
  let status: 'PASS' | 'FAIL' = 'FAIL'; let error: string | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(gate.executable === 'node' ? process.execPath : electron,
        [path.join(ROOT, 'out/test', `${gate.entry}.js`), ...gate.args],
        { cwd: ROOT, windowsHide: true, stdio: ['ignore', log, log] });
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        // Only this child and its fixture descendants; never kill by image name.
        if (child.pid !== undefined) {
          const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
          killer.on('error', () => { child.kill(); });
        }
      }, gate.timeout);
      child.once('error', reason => { clearTimeout(timer); reject(reason); });
      child.once('close', code => {
        clearTimeout(timer);
        if (timedOut) reject(new Error('Gate timed out; only its fixture process tree was terminated'));
        else if (code !== 0) reject(new Error(`Child exited ${code}`));
        else resolve();
      });
    });
    const output = fs.readFileSync(logFile, 'utf8');
    if (!gate.evidence.test(output)) throw new Error(`Missing fresh completion marker: ${gate.evidence.source}`);
    status = 'PASS';
  } catch (reason) { error = redact(reason instanceof Error ? reason.message : String(reason)); }
  finally { fs.closeSync(log); }
  entries.push({ gate: gate.id, bugs: gate.bugs, status, seconds: Math.round((Date.now() - started) / 100) / 10,
    log: path.relative(ROOT, logFile), ...(error === undefined ? {} : { error }) });
  console.log(`${status} ${gate.id}${error === undefined ? '' : `: ${error}`} (${entries.at(-1)!.seconds}s)`);
}
async function main(): Promise<void> {
  if (process.platform !== 'win32') throw new Error('Run these gates on Windows 11');
  const candidates = label === undefined ? [] : ['', '-fixture'].map(suffix => path.join(ROOT, 'release', label + suffix, 'VOID HORIZON-win32-x64/VOID HORIZON.exe'));
  const candidateHashes = candidates.map(file => ({ file: path.relative(ROOT, file), sha256: createHash('sha256').update(fs.readFileSync(file)).digest('hex') }));
  for (const gate of plan(ROOT, repeat, label)) {
    await run(gate);
    // Retain evidence but stop on a failure: later GUI tests must not overlap leftover windows.
    if (entries.at(-1)!.status === 'FAIL') break;
  }
  const expected = plan(ROOT, repeat, label).length;
  const passed = entries.filter(entry => entry.status === 'PASS').length;
  const failed = entries.filter(entry => entry.status === 'FAIL').length;
  const summary = { schema: 1, generatedAt: new Date().toISOString(), runtime: pkg.devDependencies.electron,
    candidate: label ?? 'source only', candidateHashes, repeat, passed, failed, notRun: expected - entries.length,
    automated: passed === expected ? 'PASS' : 'FAIL', acceptance: 'PARTIAL', entries, remaining,
    safety: 'Fresh disposable fixtures only; no owner profile, account, firewall rule or OS settings changed.' };
  fs.writeFileSync(path.join(destination, 'report.json'), JSON.stringify(summary, null, 2));
  console.log(`Open-bug gates: ${passed}/${expected} PASS; ${failed} FAIL; ${expected - entries.length} NOT RUN`);
  console.log(`Evidence: ${path.relative(ROOT, destination)}\\report.json`);
  for (const item of remaining) console.log(`${item.status} ${item.bug}: ${item.reason}`);
  if (passed !== expected) process.exitCode = 1;
}
void main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
