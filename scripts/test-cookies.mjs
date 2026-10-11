// Two launches over one fresh fixture profile: the first saves the opt-in, the second
// proves it is applied before app ready (the policy is a process-wide Chromium switch).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import electron from 'electron';

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-cookies-'));
for (const mode of ['off', 'on']) {
  const result = spawnSync(electron, ['out/test/cookies/run.js', `--cookie-mode=${mode}`, `--cookie-data=${data}`], {
    stdio: 'inherit', timeout: 120000, windowsHide: true,
  });
  if (result.error) console.error(result.error);
  if (result.status !== 0) process.exit(result.status ?? 1);
}
