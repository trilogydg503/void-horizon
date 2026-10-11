import { spawnSync } from 'node:child_process';
import process from 'node:process';
import console from 'node:console';
import electron from 'electron';

for (const scale of [1, 1.25, 1.5, 1.75, 2]) {
  const result = spawnSync(electron, ['out/test/accessibility/run.js', `--test-scale=${scale}`], {
    stdio: 'inherit', timeout: 120000, windowsHide: true,
  });
  if (result.error) console.error(result.error);
  if (result.status !== 0) process.exit(result.status ?? 1);
}
