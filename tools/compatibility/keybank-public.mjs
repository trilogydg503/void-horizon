// Parent owns cleanup after Electron releases its profile locks. No owner profile access.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { fileURLToPath, URL } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../../', import.meta.url));
const flags = process.argv.slice(2);
if (flags.some(flag => !['--interactive', '--http1'].includes(flag)) || new Set(flags).size !== flags.length) {
  throw new Error('Supported options: --interactive, --http1 (diagnostic comparison only).');
}
const temp = fs.realpathSync.native(os.tmpdir());
const profile = fs.mkdtempSync(path.join(temp, 'void-horizon-bank-public-'));
if (path.dirname(profile) !== temp || !path.basename(profile).startsWith('void-horizon-bank-public-')) {
  throw new Error('Unexpected temporary profile path; cleanup refused.');
}
let code;
try {
  const child = spawnSync(path.join(root, 'node_modules/electron/dist/electron.exe'), [
    path.join(root, 'out/test/compatibility/keybank-public.js'), `--diagnostic-profile=${profile}`,
    ...(flags.includes('--interactive') ? ['--interactive'] : []),
    ...(flags.includes('--http1') ? ['--disable-http2'] : []),
  ], { cwd: root, stdio: 'inherit', windowsHide: !flags.includes('--interactive') });
  code = child.status ?? 1;
} finally {
  // The only recursive target is this parent's mkdtemp result under the verified TEMP root.
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  console.log('Temporary diagnostic profile deleted.');
}
process.exitCode = code;
