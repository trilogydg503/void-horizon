/** Positive controls for BUG-065 evidence. Only these fixture child processes fail. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(__dirname, '../../..');
const destination = fs.mkdtempSync(path.join(ROOT, 'test-results/beforeunload-controls-'));

async function run(): Promise<void> {
  for (const control of ['main', 'shortcut', 'ipc']) {
    const file = path.join(destination, `${control}.log`);
    const log = fs.openSync(file, 'wx');
    let code: number | null;
    try {
      code = await new Promise<number | null>((resolve, reject) => {
        const child = spawn(path.join(ROOT, 'node_modules/electron/dist/electron.exe'),
          [path.join(__dirname, 'run.js'), `--diagnostic-close=${control}`],
          { cwd: ROOT, windowsHide: true, stdio: ['ignore', log, log] });
        const timer = setTimeout(() => {
          if (child.pid !== undefined) {
            const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
            killer.on('error', () => { child.kill(); });
          }
          reject(new Error(`Close attribution control timed out: ${control}`));
        }, 90000);
        child.once('error', error => { clearTimeout(timer); reject(error); });
        child.once('close', status => { clearTimeout(timer); resolve(status); });
      });
    } finally { fs.closeSync(log); }
    assert.equal(code, 1, `${control} must fail visibly, never become a passing media check`);
    const output = fs.readFileSync(file, 'utf8');
    assert.match(output, /Fixture tab destroyed while arming media: tab=\d+ wc=\d+ owner=\d+/);
    assert.match(output, /source closeTab tab=\d+/);
    assert.match(output, /source contents\.close tab=\d+ wc=\d+ owner=\d+/);
    assert.match(output, /native completion true/);
    assert.doesNotMatch(output, /Beforeunload summary:/);
    const evidencePath = /Fixture failure evidence: (.+)/.exec(output)?.[1]?.trim();
    assert.ok(evidencePath);
    const evidence = JSON.parse(fs.readFileSync(evidencePath, 'utf8')) as { control: string; stage: string; trace: string[] };
    assert.equal(evidence.control, control);
    assert.match(evidence.stage, /cycle 0 arming navigation arming media/);
    assert.ok(evidence.trace.some(entry => /destroyed/.test(entry)));
    if (control === 'main') assert.match(output, /at arm /);
    else assert.match(output, /source command close tab=\d+/);
    if (control === 'shortcut') {
      assert.match(output, /input keyDown key=w control=true/i);
      assert.match(output, /BrowserShell\.shortcut/);
    }
    if (control === 'ipc') assert.match(output, /ui-ipc\.js/);
    console.log(`PASS [close attribution] ${control}: deliberate destruction fails with its source and persistent evidence`);
  }
  console.log('Close attribution controls: 3 PASS');
  console.log(`Evidence: ${path.relative(ROOT, destination)}`);
}

void run().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
