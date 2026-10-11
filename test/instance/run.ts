/**
 * Phase 2b: one VOID HORIZON process per profile, using the production entry point.
 *
 * Runs under plain Node and launches the real app with an isolated `--user-data-dir`
 * (never the owner's profile). Requests are observed at the local fixture server.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FixtureServer } from '../fixtures/server';
import { SESSION_FILE, type SavedSession } from '../../src/main/session-restore';
import { HISTORY_FILE } from '../../src/main/history';

const ROOT = path.join(__dirname, '../../..');
const PACKAGED = process.argv.find((arg) => arg.startsWith('--packaged-exe='))?.slice(15);
const ELECTRON = PACKAGED ?? path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-instance-'));
const results: string[] = [];
let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean, ms = 20000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (predicate()) return; await delay(100); }
  throw new Error(`Timed out: ${stage}`);
}
function pass(name: string): void { results.push(name); console.log(`PASS [instance] ${name}`); stage = `after ${name}`; }

interface Launched { readonly child: ChildProcess; readonly started: number; exitCode: number | null; exited: boolean; output: string }
function launch(target?: string): Launched {
  const args = [...(PACKAGED ? [] : [ROOT]), `--user-data-dir=${DATA}`, ...(target === undefined ? [] : [target])];
  const child = spawn(ELECTRON, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: false });
  const launched: Launched = { child, started: Date.now(), exitCode: null, exited: false, output: '' };
  child.stdout?.on('data', (chunk: Buffer) => { launched.output += chunk.toString(); });
  child.stderr?.on('data', (chunk: Buffer) => { launched.output += chunk.toString(); });
  child.on('exit', (code) => { launched.exitCode = code; launched.exited = true; });
  return launched;
}

/** Normal close: WM_CLOSE to the process's windows, like clicking the close button. */
async function closeNormally(launched: Launched): Promise<void> {
  spawnSync('taskkill', ['/PID', String(launched.child.pid)], { stdio: 'ignore' });
  try { await wait(() => launched.exited, 15000); } catch (error: unknown) {
    spawnSync('taskkill', ['/F', '/T', '/PID', String(launched.child.pid)], { stdio: 'ignore' });
    throw error;
  }
}

async function run(): Promise<void> {
  const fixture = new FixtureServer(); await fixture.start();
  const page = (host: 'site' | 'cdn', token: string): string => `${fixture.origin(host)}/annoyance.html?t=${token}`;
  const loaded = (token: string): boolean => fixture.seen(token).some((request) => request.path === '/annoyance.html');
  const sent = (token: string, file: string): boolean => fixture.seen(token).some((request) => request.path === `/${file}`);
  const launched: Launched[] = [];
  try {
    stage = 'primary launch';
    const first = launch(page('cdn', 'primary')); launched.push(first);
    await wait(() => loaded('primary') && sent('primary', 'ordinary.js'));
    assert.equal(first.exited, false);
    // Production bundled EasyList blocks this fixture request before it is sent.
    assert.equal(sent('primary', 'ad_header.js'), false);
    pass('the first launch opens its address with Horizon Shield protecting the first request');

    stage = 'second launch with an address';
    const second = launch(page('site', 'forwarded')); launched.push(second);
    await wait(() => second.exited);
    assert.equal(second.exitCode, 0, second.output);
    await wait(() => loaded('forwarded') && sent('forwarded', 'ordinary.js'));
    assert.equal(sent('forwarded', 'ad_header.js'), false);
    assert.equal(first.exited, false);
    pass('a second launch exits and its address opens, protected, in the running window');

    stage = 'second launch without an address';
    const documents = (token: string): number => fixture.seen(token).filter((request) => request.path === '/annoyance.html').length;
    const third = launch(); launched.push(third);
    await wait(() => third.exited);
    assert.equal(third.exitCode, 0, third.output);
    await delay(500);
    // Nothing navigates or reloads: each page was requested exactly once.
    assert.equal(documents('primary'), 1); assert.equal(documents('forwarded'), 1);
    pass('a second launch without an address only brings the window forward, reloading nothing');

    stage = 'primary close';
    await closeNormally(first);
    stage = 'production restore after normal exit';
    const saved = JSON.parse(fs.readFileSync(path.join(DATA, SESSION_FILE), 'utf8')) as SavedSession;
    assert.equal(saved.tabs.length, 2); assert.equal(saved.activeIndex, 1);
    // No websites are opened on this restart. Seed expiry into only this fixture profile.
    const historyFile = path.join(DATA, HISTORY_FILE);
    const retainedHistory = JSON.parse(fs.readFileSync(historyFile, 'utf8')) as { schema: number; entries: { url: string; title: string; visitedAt: number }[] };
    const expiredUrl = 'https://expired-fixture.example/';
    retainedHistory.entries.push({ url: expiredUrl, title: 'Expired fixture', visitedAt: Date.now() - 91 * 86400000 });
    fs.writeFileSync(historyFile, JSON.stringify(retainedHistory));
    const restored = launch(); launched.push(restored);
    await wait(() => fs.statSync(path.join(DATA, SESSION_FILE)).isFile());
    await delay(2000);
    assert.equal(restored.exited, false, restored.output);
    assert.equal(documents('primary'), 1); assert.equal(documents('forwarded'), 1);
    await wait(() => {
      const history = JSON.parse(fs.readFileSync(historyFile, 'utf8')) as typeof retainedHistory;
      return history.entries.length === retainedHistory.entries.length - 1 && !history.entries.some((entry) => entry.url === expiredUrl);
    });
    await closeNormally(restored);
    const prunedHistory = JSON.parse(fs.readFileSync(historyFile, 'utf8')) as typeof retainedHistory;
    assert.equal(prunedHistory.entries.length, retainedHistory.entries.length - 1);
    assert.equal(prunedHistory.entries.some((entry) => entry.url === expiredUrl), false);
    pass('BUG-049 production idle restart removes expired history from disk without opening websites');
    pass('production restart restores ordered tabs without making any automatic website requests');

    stage = 'lock released';
    const again = launch(page('cdn', 'after')); launched.push(again);
    await wait(() => loaded('after'));
    assert.equal(again.exited, false);
    await delay(500); // wait for the bounded tab snapshot debounce
    const crashBytes = fs.readFileSync(path.join(DATA, SESSION_FILE));
    spawnSync('taskkill', ['/F', '/T', '/PID', String(again.child.pid)], { stdio: 'ignore' });
    await wait(() => again.exited);
    const recovered = launch(); launched.push(recovered);
    await delay(2000);
    assert.equal(recovered.exited, false, recovered.output);
    assert.deepEqual(fs.readFileSync(path.join(DATA, SESSION_FILE)), crashBytes);
    assert.equal(documents('after'), 1);
    await closeNormally(recovered);
    pass('production recovers the last atomic snapshot after process termination without replaying websites');
    pass('closing the window releases the lock; the next launch becomes the primary');
  } finally {
    for (const item of launched) if (!item.exited) spawnSync('taskkill', ['/F', '/T', '/PID', String(item.child.pid)], { stdio: 'ignore' });
    await fixture.stop();
  }
}

const timer = setTimeout(() => { console.error(`Instance suite timeout: ${stage}`); process.exit(1); }, 120000);
void run().then(() => {
  clearTimeout(timer);
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, PACKAGED ? 'test-results/packaged-instance-results.json' : 'test-results/instance-results.json'), JSON.stringify({ results, passed: results.length, profile: DATA }, null, 2));
  console.log(`Instance summary: ${results.length} PASS`);
  process.exit(0);
}).catch((error: unknown) => { console.error(`Failure during ${stage}:`, error); process.exit(1); });
