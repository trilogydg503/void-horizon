// Maintainer-only metadata refresh. Packaging itself stays offline except for runtime cache misses.
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { execFileSync } from 'node:child_process';
import { URL, fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!process.env.npm_execpath) throw new Error('Use npm run licenses:refresh');
const lock = JSON.parse(await fs.readFile(path.join(root, 'package-lock.json'), 'utf8'));
const sources = [];
for (const [relative, record] of Object.entries(lock.packages)) {
  if (!relative || record.dev || record.license !== 'MPL-2.0') continue;
  const meta = JSON.parse(await fs.readFile(path.join(root, relative, 'package.json'), 'utf8'));
  const published = JSON.parse(execFileSync(process.execPath,
    [process.env.npm_execpath, 'view', `${meta.name}@${record.version}`, 'gitHead', 'repository', '--json'],
    { encoding: 'utf8', timeout: 30000 }));
  const repository = published.repository;
  const match = /github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(repository?.url ?? '');
  if (!match || !/^[0-9a-f]{40}$/.test(published.gitHead ?? '')) throw new Error(`Review source metadata: ${meta.name}`);
  const directory = repository.directory ?? '';
  if (directory && !/^[\w./-]+$/.test(directory)) throw new Error('Invalid source directory');
  sources.push({ name: meta.name, version: record.version, gitHead: published.gitHead,
    preferredSource: `https://github.com/${match[1]}/tree/${published.gitHead}${directory ? `/${directory}` : ''}` });
}
await fs.mkdir(path.join(root, 'assets/licenses'), { recursive: true });
await fs.writeFile(path.join(root, 'assets/licenses/MPL-SOURCES.json'), JSON.stringify({ schema: 1,
  reviewedAt: new Date().toISOString(), evidence: 'npm view <exact name@version> gitHead repository --json', sources }, null, 2) + '\n');
console.log(`Recorded exact preferred-source links for ${sources.length} unmodified MPL packages.`);
