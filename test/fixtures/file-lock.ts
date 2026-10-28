/** Native Windows sharing refusal against a caller-owned TEMP fixture file only. */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/** BUG-113: the helper's status, memory and CPU time from tasklist, read before the timeout kill. */
function helperState(pid: number | undefined): string {
  if (pid === undefined) return 'state unknown';
  try {
    const row = execFileSync('tasklist', ['/v', '/fo', 'csv', '/nh', '/fi', `PID eq ${pid}`], { encoding: 'utf8', timeout: 5000, windowsHide: true }).trim();
    const fields = row.startsWith('"') ? row.slice(1, -1).split('","') : [];
    return fields.length >= 8 ? `status ${fields[5]}, memory ${fields[4]}, CPU time ${fields[7]}` : `tasklist: ${row.slice(0, 120) || '(empty)'}`;
  } catch (error) { return `tasklist failed: ${(error as Error).message.split('\n')[0]}`; }
}

export async function holdFixtureFile(file: string): Promise<() => Promise<void>> {
  const relative = path.relative(path.resolve(os.tmpdir()), path.resolve(file));
  assert.ok(!relative.startsWith('..') && !path.isAbsolute(relative) && relative.split(path.sep)[0]!.startsWith('void-'), 'Lock only a disposable VOID fixture');
  // BUG-113: the first statement prints a host marker, splitting PowerShell start from File.Open.
  const program = [
    '[Console]::WriteLine("FIXTURE_LOCK_HOST")',
    '$ErrorActionPreference = "Stop"',
    '$fixtureStream = [System.IO.File]::Open($env:VH_FIXTURE_LOCK_FILE, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)',
    'try { [Console]::WriteLine("FIXTURE_LOCK_READY"); [Console]::ReadLine() | Out-Null } finally { $fixtureStream.Dispose() }',
  ].join('\n');
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', program],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, VH_FIXTURE_LOCK_FILE: file } });
  let stderr = ''; child.stderr.on('data', (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-2048); });
  const exited = new Promise<number | null>((resolve) => child.once('exit', resolve));
  // BUG-113: record when Windows actually created the helper, for the timeout evidence.
  const started = Date.now(); let spawnedAfter: number | undefined; let hostAfter: number | undefined;
  child.once('spawn', () => { spawnedAfter = Date.now() - started; });
  await new Promise<void>((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => {
      const evidence = `pid ${child.pid ?? 'none'}, process created ${spawnedAfter === undefined ? 'never' : `after ${spawnedAfter} ms`}, `
        + `host marker ${hostAfter === undefined ? 'never' : `after ${hostAfter} ms`}, ${helperState(child.pid)}, `
        + `stdout ${output.length} chars, stderr: ${stderr.trim().slice(-300) || '(none)'}`;
      child.kill(); reject(new Error(`Fixture file lock timed out after ${Date.now() - started} ms (${evidence})`));
    }, 10000);
    child.once('error', (error) => { clearTimeout(timer); reject(error); });
    child.once('exit', () => { clearTimeout(timer); reject(new Error(`Fixture file lock exited before ready: ${stderr}`)); });
    child.stdout.on('data', (chunk: Buffer) => {
      output = (output + chunk.toString()).slice(-2048);
      if (hostAfter === undefined && output.includes('FIXTURE_LOCK_HOST')) hostAfter = Date.now() - started;
      if (output.includes('FIXTURE_LOCK_READY')) { clearTimeout(timer); resolve(); }
    });
  });
  let released = false;
  return async () => {
    if (released) return; released = true;
    child.stdin.end('\n');
    let timer: NodeJS.Timeout | undefined;
    try {
      const exit = await Promise.race([exited, new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => { child.kill(); reject(new Error('Fixture file lock release timed out')); }, 10000);
      })]);
      assert.equal(exit, 0, stderr);
    } finally { clearTimeout(timer); }
  };
}
