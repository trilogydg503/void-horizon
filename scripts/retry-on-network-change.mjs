/**
 * Run a native Electron suite; rerun it once only when it exits 75, meaning its own
 * network log proved that a Windows network change (Chromium ERR_NETWORK_CHANGED)
 * coincided with the failing check (BUG-066). Any other failure, or a second proven
 * failure, fails normally.
 *   node scripts/retry-on-network-change.mjs out/test/https/run.js
 */
import console from 'node:console';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

export const NETWORK_CHANGE_EXIT = 75;
const electron = createRequire(import.meta.url)('electron');
const run = () => spawnSync(electron, process.argv.slice(2), { stdio: 'inherit' }).status ?? 1;
let code = run();
if (code === NETWORK_CHANGE_EXIT) {
  console.log('ENVIRONMENT [retry] A Windows network change aborted in-flight fixture requests; rerunning this suite once.');
  code = run();
  if (code === NETWORK_CHANGE_EXIT) {
    console.error('ENVIRONMENT [retry] A network change interrupted the rerun as well; reporting FAIL.');
    code = 1;
  }
}
process.exit(code);
