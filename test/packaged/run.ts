/** Archive/hardening checks plus production launch and a separately packaged native fixture. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { productionCookies } from './production-cookies';
import { verifyProductionArchive } from './freshness';

const ROOT = path.join(__dirname, '../../..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string; devDependencies: { electron: string } };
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
  // Check every shipped app module/asset, including files outside the former subset.
  const freshness = verifyProductionArchive(ROOT, entries, (file) => asar.extractFile(archive, file.replaceAll('/', path.sep)));
  pass(`production ASAR byte-matches all ${freshness.modules} compiled app modules and ${freshness.assets} curated assets; excludes fixtures, installer, development files and source maps`);
  const wire = await fuses.getCurrentFuseWire(exe);
  const { FuseV1Options: options, FuseState: state } = fuses;
  for (const name of [options.RunAsNode, options.EnableNodeOptionsEnvironmentVariable, options.EnableNodeCliInspectArguments, options.GrantFileProtocolExtraPrivileges]) assert.equal(wire[name], state.DISABLE);
  for (const name of [options.OnlyLoadAppFromAsar, options.EnableEmbeddedAsarIntegrityValidation]) assert.equal(wire[name], state.ENABLE);
  pass('executable fuse readback confirms ASAR integrity/loading and disabled Node/inspect/environment/file privileges');
  const inventory = JSON.parse(fs.readFileSync(path.join(directory, 'resources/DEPENDENCIES.json'), 'utf8')) as { name: string; version: string; license: string; preferredSource?: string }[];
  const notice = fs.readFileSync(path.join(directory, 'resources/THIRD-PARTY-NOTICES.txt'), 'utf8');
  assert.equal(entries.some((file) => /\/node_modules\/sprintf-js(?:\/|$)/.test(file)), false, 'Unused vulnerable sprintf-js must not ship');
  assert.equal(entries.includes('/node_modules/mammoth/bin/mammoth'), false, 'Unused Mammoth CLI must not ship');
  for (const file of entries.filter((file) => /\/node_modules\/argparse\/package\.json$/.test(file))) {
    const meta = JSON.parse(asar.extractFile(archive, file.slice(1).replaceAll('/', path.sep)).toString()) as { version: string };
    assert.equal(meta.version.startsWith('1.'), false, 'The vulnerable CLI closure must not be copied indirectly');
  }
  const mammoth = JSON.parse(asar.extractFile(archive, path.join('node_modules', 'mammoth', 'package.json')).toString()) as { bin?: unknown; dependencies: Record<string, string> };
  assert.equal(mammoth.bin, undefined); assert.equal(mammoth.dependencies['argparse'], undefined);
  assert.ok(notice.includes('library-only packaging'));
  for (const item of inventory) {
    assert.ok(notice.includes(`${item.name} ${item.version}`));
    if (item.license === 'MPL-2.0') { assert.ok(item.preferredSource?.startsWith('https://github.com/')); assert.ok(notice.includes(item.preferredSource!)); }
  }
  for (const file of ['LICENSE', 'LICENSES.chromium.html', 'resources/filter-notices/NOTICE.md', 'resources/filter-notices/PROVENANCE.json']) assert.ok(fs.statSync(path.join(directory, file)).size > 0);
  // BUG-143: every list licence text named by provenance (uBlock filters: GPL-3.0) sits beside the notices.
  const filterProvenance = JSON.parse(fs.readFileSync(path.join(directory, 'resources/filter-notices/PROVENANCE.json'), 'utf8')) as { lists: { licenseFile?: string }[] };
  for (const list of filterProvenance.lists.filter((item) => item.licenseFile !== undefined))
    assert.ok(fs.readFileSync(path.join(directory, 'resources/filter-notices', list.licenseFile!), 'utf8').includes('GNU GENERAL PUBLIC LICENSE'), `Missing ${list.licenseFile!}`);
  assert.ok(fs.readFileSync(path.join(directory, 'resources/VOID-HORIZON-LICENSE.txt')).equals(fs.readFileSync(path.join(ROOT, 'LICENSE'))), 'Missing or changed application license');
  assert.ok(notice.includes('GPL-3.0-or-later. See resources/VOID-HORIZON-LICENSE.txt'));
  pass('full dependency license texts, source archives, runtime notices and filter provenance are shipped');
  assert.ok(fs.readFileSync(path.join(directory, 'resources/update-helper.ps1')).equals(fs.readFileSync(path.join(ROOT, 'scripts/update-helper.ps1'))), 'Stale or missing restart helper');
  pass('the app-update restart helper ships beside the archive and byte-matches its source');
  await launch(process.execPath, [path.join(ROOT, 'out/test/instance/run.js'), `--packaged-exe=${exe}`]);
  const instance = JSON.parse(fs.readFileSync(path.join(ROOT, 'test-results/packaged-instance-results.json'), 'utf8')) as { passed: number };
  assert.equal(instance.passed, 7);
  await launch(process.execPath, [path.join(ROOT, 'out/test/startup-cache/run.js'), '--expect-clean', `--packaged-exe=${exe}`]);
  const startupCache = JSON.parse(fs.readFileSync(path.join(ROOT, 'test-results/startup-cache-packaged.json'), 'utf8')) as { outcome: string; checks: string[] };
  assert.equal(startupCache.outcome, 'passed'); assert.equal(startupCache.checks.length, 7);
  await productionCookies(exe, DATA, pass);
  await launch(fixture, [`--fixture-dir=${DATA}`]);
  const native = JSON.parse(fs.readFileSync(path.join(DATA, 'native-results.json'), 'utf8')) as { passed: number; versions: { electron: string; chrome: string; node: string } };
  // BUG-122 adds seven cached-document-save checks to the 64 existing native checks; the right-click link
  // menu adds four text-editing stages (BUG-138), and Save link as four more (2026-12-17).
  assert.equal(native.passed, 83);
  assert.equal(native.versions.electron, pkg.devDependencies.electron, 'Executed packaged runtime must match the exact Electron pin');
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  const passed = results.length + instance.passed + native.passed + startupCache.checks.length;
  fs.writeFileSync(path.join(ROOT, 'test-results/packaged-results.json'), JSON.stringify({ results, passed, production: exe, fixture, versions: native.versions, profile: DATA }, null, 2));
  console.log(`Packaged summary: ${passed} PASS`);
}
void run().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
