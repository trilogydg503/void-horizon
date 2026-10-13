/** Prove early taskkill can report success without closure, then guard HWND readiness. */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const root = path.join(__dirname, '../../..');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-close-control-'));
const child = spawn(path.join(root, 'node_modules/electron/dist/electron.exe'),
  [path.join(__dirname, 'delayed-window.js'), `--user-data-dir=${profile}`],
  { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let exited = false;
child.on('exit', () => { exited = true; });
async function run(): Promise<void> {
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Control startup timeout')), 10000);
      let startup = '';
      const onData = (chunk: Buffer): void => {
        startup = (startup + chunk.toString()).slice(-4096);
        if (startup.includes('FIXTURE_READY_WITHOUT_WINDOW')) {
          clearTimeout(timer); child.stdout.off('data', onData); resolve();
        }
      };
      child.stdout.on('data', onData);
      child.once('error', (error) => { clearTimeout(timer); reject(error); });
    });
    const old = spawnSync('taskkill', ['/PID', String(child.pid)], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
    await new Promise<void>((resolve) => setTimeout(resolve, 2000));
    assert.equal(exited, false, 'old close command did not wait for an application window');
    console.log(`PASS [startup-close] taskkill status ${old.status} before HWND readiness leaves the fixture running`);
    const close = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
      path.join(root, 'test/startup-cache/close-window.ps1'), '-RootId', String(child.pid)],
    { encoding: 'utf8', windowsHide: true, timeout: 25000 });
    assert.equal(close.status, 0, close.stderr);
    const code = await new Promise<number | null>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Control close timeout')), 10000);
      child.once('exit', (value) => { clearTimeout(timer); resolve(value); });
      if (exited) { clearTimeout(timer); resolve(child.exitCode); }
    });
    assert.equal(code, 0);
    const guarded = spawn(path.join(root, 'node_modules/electron/dist/electron.exe'),
      [path.join(__dirname, 'delayed-window.js'), `--user-data-dir=${path.join(profile, 'guard')}`],
      { stdio: 'ignore', windowsHide: true });
    try {
      const delayedClose = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
        path.join(root, 'test/startup-cache/close-window.ps1'), '-RootId', String(guarded.pid)],
      { encoding: 'utf8', windowsHide: true, timeout: 25000 });
      assert.equal(delayedClose.status, 0, delayedClose.stderr);
      const guardedCode = await new Promise<number | null>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Guarded control close timeout')), 10000);
        guarded.once('exit', (value) => { clearTimeout(timer); resolve(value); });
      });
      assert.equal(guardedCode, 0);
    } finally {
      if (guarded.exitCode === null && guarded.pid !== undefined) spawnSync('taskkill', ['/F', '/T', '/PID', String(guarded.pid)], { stdio: 'ignore', windowsHide: true });
    }
    console.log('PASS [startup-close] PID-bound helper waits for a second delayed hidden window and closes normally');
    fs.mkdirSync(path.join(root, 'test-results'), { recursive: true });
    fs.writeFileSync(path.join(root, 'test-results/bug057-close-control.json'), JSON.stringify({
      oldCommand: { status: old.status, stdout: old.stdout, stderr: old.stderr },
      guardedClose: { status: close.status, stdout: close.stdout }, exitCode: code }, null, 2));
  } finally {
    if (!exited && child.pid !== undefined) spawnSync('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore', windowsHide: true });
  }
}
void run().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
