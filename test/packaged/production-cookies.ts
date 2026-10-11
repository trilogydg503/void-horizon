/** Saved cookie opt-in through the actual packaged main entry, observed at the server. */
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CookieServer } from '../fixtures/cookie-server';

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean): Promise<void> {
  const end = Date.now() + 20000;
  while (Date.now() < end) { if (check()) return; await delay(50); }
  throw new Error('Packaged production cookies timed out');
}
export async function productionCookies(executable: string, directory: string, pass: (name: string) => void): Promise<void> {
  const server = new CookieServer(); await server.start();
  try {
    for (const enabled of [false, true]) {
      const data = path.join(directory, enabled ? 'cookies-on' : 'cookies-off'); fs.mkdirSync(data);
      fs.writeFileSync(path.join(data, 'preferences.json'), JSON.stringify({ schema: 5, searchProvider: 'duckduckgo', shieldMode: 'balanced',
        siteExceptions: [], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: enabled }));
      const children: ChildProcess[] = [];
      const exited = new Set<ChildProcess>();
      const launch = (url: string): ChildProcess => {
        const child = spawn(executable, [`--user-data-dir=${data}`, url], { stdio: 'ignore', windowsHide: false });
        child.on('error', () => exited.add(child)); child.on('exit', () => exited.add(child)); children.push(child); return child;
      };
      const token = enabled ? 'on' : 'off';
      try {
        const primary = launch(`${server.origin('embed')}/set?t=${token}`);
        await wait(() => server.seen.some((r) => r.path === '/set' && r.token === token));
        await delay(250); // Cookie response must have committed before forwarding the embedding page.
        const secondary = launch(`${server.origin('site')}/page?t=${token}`);
        await wait(() => exited.has(secondary));
        await wait(() => server.cookies(token, '/frame').length === 1 && server.cookies(token, '/pixel').length === 1);
        const expected = enabled ? [''] : ['none=1'];
        assert.deepEqual(server.cookies(token, '/frame'), expected);
        assert.deepEqual(server.cookies(token, '/pixel'), expected);
        spawnSync('taskkill', ['/PID', String(primary.pid)], { stdio: 'ignore' });
        await wait(() => exited.has(primary));
        pass(`production packaged main loads saved cookie choice before ready: ${enabled ? 'opt-in blocks' : 'default sends'} cross-site frame and pixel cookies`);
      } finally {
        for (const child of children) if (!exited.has(child) && child.pid) spawnSync('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' });
      }
    }
  } finally { await server.stop(); }
}
