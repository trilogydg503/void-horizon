// Remove the TypeScript output directory so stale compiled files never run.
import { rm } from 'node:fs/promises';
import { URL, fileURLToPath } from 'node:url';

const outDir = fileURLToPath(new URL('../out', import.meta.url));
await rm(outDir, { recursive: true, force: true });
