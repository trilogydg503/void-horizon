/** Archive/hardening checks plus production launch and a separately packaged native fixture. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { productionCookies } from './production-cookies';

const ROOT = path.join(__dirname, '../../..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string };
const labelArgument = process.argv.find((argument) => argument.startsWith('--build-label='));
const label = labelArgument?.slice('--build-label='.length);
if (label !== undefined && !/^[a-z][a-z0-9-]{0,47}$/.test(label)) throw new Error('Invalid build label');
const directory = path.join(ROOT, 'release', label ?? pkg.version, 'VOID HORIZON-win32-x64');
const exe = path.join(directory, 'VOID HORIZON.exe');
const fixture = path.join(ROOT, 'release', label === undefined ? 'fixture' : `${label}-fixture`, 'VOID HORIZON-win32-x64', 'VOID HORIZON.exe');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-packaged-'));
const results: string[] = [];
function pass(name: string): void { results.push(name); console.log(`PASS [packaged] ${name}`); }
async function launch(command: string, args: string[]): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', windowsHide: false });
    const timer = setTimeout(() => { child.kill(); reject(new Error('Packaged child timeout')); }, 150000);
    child.on('error', (error) => { clearTimeout(timer); reject(error); });
    child.on('exit', (code) => { clearTimeout(timer); if (code === 0) resolve(); else reject(new Error(`Packaged child exited ${code}`)); });
  });
}
async function run(): Promise<void> {
  // ESM-only build tools, loaded at runtime by this plain Node test, never the app.
  const asar = await import(pathToFileURL(path.join(ROOT, 'node_modules/@electron/asar/lib/asar.js')).href) as typeof import('@electron/asar');
  const fuses = await import(pathToFileURL(path.join(ROOT, 'node_modules/@electron/fuses/dist/index.js')).href) as typeof import('@electron/fuses');
  const archive = path.join(directory, 'resources/app.asar');
  const entries = asar.listPackage(archive, { isPack: false }).map((file) => file.replaceAll('\\', '/'));
  assert.ok(entries.includes('/out/src/main/main.js'));
  assert.ok(entries.includes('/assets/icons/void-horizon.ico'));
  assert.ok(entries.includes('/assets/filters/PROVENANCE.json'));
  assert.equal(entries.some((file) => /^\/(test|tools|profile|profiles|test-results|\.git)(\/|$)/.test(file) || file.startsWith('/out/test/') || file.startsWith('/node_modules/electron/')), false);
  assert.equal(entries.some((file) => file.startsWith('/out/') && file.endsWith('.map')), false);
  const production = JSON.parse(asar.extractFile(archive, 'package.json').toString()) as { main: string; devDependencies?: unknown };
  assert.equal(production.main, 'out/src/main/main.js'); assert.equal(production.devDependencies, undefined);
  // The companion must not be the only package with the fix: compare production modules.
  for (const file of ['out/src/main/downloads.js', 'out/src/main/download-path.js', 'out/src/shared/browser.js', 'out/ui/src/ui/browser.js', 'out/src/main/profiles.js', 'out/src/main/shield/pipeline.js', 'out/src/main/tabs.js', 'out/src/main/shield/frame-cosmetics.js', 'out/src/main/shield/cosmetics.js', 'out/src/main/shield/youtube-preload.js', 'out/src/main/shield/youtube-policy.js', 'out/src/main/shield/exceptions.js', 'out/src/main/bookmarks.js', 'out/src/main/history.js', 'out/src/main/json-file.js']) {
    assert.deepEqual(asar.extractFile(archive, file.replaceAll('/', path.sep)), fs.readFileSync(path.join(ROOT, file)), `Stale production module: ${file}`);
  }
  pass('production ASAR contains current download fixes, app, icon and licensed baseline; excludes fixtures, installer, development files and source maps');
  const wire = await fuses.getCurrentFuseWire(exe);
  const { FuseV1Options: options, FuseState: state } = fuses;
  for (const name of [options.RunAsNode, options.EnableNodeOptionsEnvironmentVariable, options.EnableNodeCliInspectArguments, options.GrantFileProtocolExtraPrivileges]) assert.equal(wire[name], state.DISABLE);
  for (const name of [options.OnlyLoadAppFromAsar, options.EnableEmbeddedAsarIntegrityValidation]) assert.equal(wire[name], state.ENABLE);
  pass('executable fuse readback confirms ASAR integrity/loading and disabled Node/inspect/environment/file privileges');
  const inventory = JSON.parse(fs.readFileSync(path.join(directory, 'resources/DEPENDENCIES.json'), 'utf8')) as { name: string; version: string; license: string; preferredSource?: string }[];
  const notice = fs.readFileSync(path.join(directory, 'resources/THIRD-PARTY-NOTICES.txt'), 'utf8');
  for (const item of inventory) {
    assert.ok(notice.includes(`${item.name} ${item.version}`));
    if (item.license === 'MPL-2.0') { assert.ok(item.preferredSource?.startsWith('https://github.com/')); assert.ok(notice.includes(item.preferredSource!)); }
  }
  for (const file of ['LICENSE', 'LICENSES.chromium.html', 'resources/filter-notices/NOTICE.md', 'resources/filter-notices/PROVENANCE.json']) assert.ok(fs.statSync(path.join(directory, file)).size > 0);
  pass('full dependency license texts, source archives, runtime notices and filter provenance are shipped');
  await launch(process.execPath, [path.join(ROOT, 'out/test/instance/run.js'), `--packaged-exe=${exe}`]);
  const instance = JSON.parse(fs.readFileSync(path.join(ROOT, 'test-results/packaged-instance-results.json'), 'utf8')) as { passed: number };
  assert.equal(instance.passed, 7);
  await productionCookies(exe, DATA, pass);
  await launch(fixture, [`--fixture-dir=${DATA}`]);
  const native = JSON.parse(fs.readFileSync(path.join(DATA, 'native-results.json'), 'utf8')) as { passed: number };
  assert.equal(native.passed, 19);
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/packaged-results.json'), JSON.stringify({ results, passed: results.length + instance.passed + native.passed, production: exe, fixture, profile: DATA }, null, 2));
  console.log(`Packaged summary: ${results.length + instance.passed + native.passed} PASS`);
}
void run().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
