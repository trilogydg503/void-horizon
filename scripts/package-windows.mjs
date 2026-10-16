// Unsigned local Windows preview. Stage an allowlist, never the whole repository.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import process from 'node:process';
import console from 'node:console';
import { packager } from '@electron/packager';
import { flipFuses, FuseVersion, FuseV1Options } from '@electron/fuses';

const root = fileURLToPath(new URL('../', import.meta.url));
const fixture = process.argv.includes('--fixture');
if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('This milestone builds on Windows x64 only.');
const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(await fs.readFile(path.join(root, 'package-lock.json'), 'utf8'));
const mplSources = JSON.parse(await fs.readFile(path.join(root, 'assets/licenses/MPL-SOURCES.json'), 'utf8'));
const labelArgument = process.argv.find((argument) => argument.startsWith('--build-label='));
const label = labelArgument?.slice('--build-label='.length);
if (label !== undefined && !/^[a-z][a-z0-9-]{0,47}$/.test(label)) throw new Error('Invalid build label; use 1-48 lowercase letters, digits or hyphens, starting with a letter.');
const destination = path.join(root, 'release', label === undefined ? (fixture ? 'fixture' : pkg.version) : `${label}${fixture ? '-fixture' : ''}`);
await fs.mkdir(destination, { recursive: true });
const output = path.join(destination, 'VOID HORIZON-win32-x64');
try { await fs.access(output); throw new Error(`Output exists: ${output}. Move it aside before rebuilding; it is never overwritten.`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const stage = await fs.mkdtemp(path.join(destination, '.stage-'));
if (!stage.startsWith(`${destination}${path.sep}.stage-`)) throw new Error('Unsafe staging cleanup path');

async function copy(source, target = source, filter) {
  await fs.cp(path.join(root, source), path.join(stage, target), { recursive: true, dereference: false, filter });
}
const jsOnly = async (file) => (await fs.lstat(file)).isDirectory() || file.endsWith('.js');
const notices = ['VOID HORIZON third-party software notices', '',
  'Application code: proprietary / UNLICENSED. This file covers unmodified dependencies, not a public release license.',
  'Runtime: see LICENSE and LICENSES.chromium.html beside the executable.',
  'Filter lists: see resources/filter-notices/NOTICE.md and PROVENANCE.json.', '',
  'Preferred MPL source code is linked per module below; npm archives contain the distributed builds.',
  'Keep these notices with the complete application folder.', ''];
const inventory = [];
// Reviewed 2026-10-15: these npm packages publish their licence only as a README "License" section.
const README_LICENSES = new Set(['isarray@1.0.0']);
// Reviewed 2026-10-15: npm package has only a header notice; full upstream LICENSE kept in assets.
const SUPPLEMENTAL_LICENSES = new Map([['qrcode-generator@2.0.4', 'assets/licenses/qrcode-generator-LICENSE.txt']]);
async function readmeLicense(modulePath) {
  const readme = await fs.readFile(path.join(modulePath, 'README.md'), 'utf8');
  const start = readme.search(/^##\s+License\s*$/im);
  if (start < 0) throw new Error(`README licence section missing: ${modulePath}`);
  return readme.slice(start).trim();
}
try {
  await fs.writeFile(path.join(stage, 'package.json'), JSON.stringify({
    name: pkg.name, productName: pkg.productName, version: pkg.version, description: pkg.description,
    license: pkg.license, main: fixture ? 'out/test/packaged/native.js' : pkg.main,
    dependencies: pkg.dependencies,
  }, null, 2));
  await copy('out/src/main', undefined, jsOnly);
  await copy('out/src/shared', undefined, jsOnly);
  await copy('out/ui/src/ui', undefined, jsOnly);
  for (const file of await fs.readdir(path.join(root, 'src/ui'))) {
    if (/\.(html|css)$/.test(file)) await copy(`src/ui/${file}`);
  }
  await copy('assets/icons/void-horizon.ico');
  await copy('assets/licenses/MPL-SOURCES.json');
  const provenance = JSON.parse(await fs.readFile(path.join(root, 'assets/filters/PROVENANCE.json'), 'utf8'));
  await copy('assets/filters/PROVENANCE.json');
  await copy('assets/filters/NOTICE.md');
  for (const list of provenance.lists) await copy(`assets/filters/${list.file}`);
  if (fixture) {
    await copy('out/test/packaged/native.js');
    await copy('out/test/packaged/private-storage.js');
    await copy('out/test/packaged/frame-cosmetics.js');
    await copy('out/test/packaged/player.js');
    await copy('out/test/harness.js');
    await copy('out/test/fixtures', undefined, jsOnly);
    await copy('out/test/download-folder/checks.js');
    await copy('out/test/capture.js');
  }
  // Electron is a runtime builtin here. Ghostery's Electron peer makes npm mark
  // the npm Electron installer and its tree as production; never ship that tree.
  // Node resolution: a dependency nested under its dependent wins over the hoisted copy.
  const resolveLocked = (name, from) => {
    for (let base = from; ; base = base.includes('/node_modules/') ? base.slice(0, base.lastIndexOf('/node_modules/')) : '') {
      const candidate = `${base ? `${base}/` : ''}node_modules/${name}`;
      if (lock.packages[candidate]) return candidate;
      if (!base) return undefined;
    }
  };
  const needed = new Set();
  function visit(name, from) {
    if (name === 'electron') return;
    const relative = resolveLocked(name, from);
    if (!relative) throw new Error(`Missing locked dependency: ${name} (from ${from || 'app'})`);
    if (needed.has(relative)) return;
    needed.add(relative);
    for (const dependency of Object.keys(lock.packages[relative].dependencies ?? {})) visit(dependency, relative);
  }
  Object.keys(pkg.dependencies).forEach((name) => visit(name, ''));
  for (const relative of [...needed].sort()) {
    const record = lock.packages[relative];
    const segment = '(?:@[\\w.-]+\\/)?[\\w.-]+';
    if (!new RegExp(`^node_modules\\/${segment}(?:\\/node_modules\\/${segment})?$`).test(relative)) throw new Error(`Review deeply nested production dependency before packaging: ${relative}`);
    const parent = relative.includes('/node_modules/') ? relative.slice(0, relative.lastIndexOf('/node_modules/')) : undefined;
    if (parent !== undefined && !needed.has(parent)) throw new Error(`Nested dependency without its packaged parent: ${relative}`);
    const modulePath = path.join(root, relative);
    const meta = JSON.parse(await fs.readFile(path.join(modulePath, 'package.json'), 'utf8'));
    if (meta.version !== record.version) throw new Error(`Installed/locked version mismatch: ${relative}`);
    const licenses = (await fs.readdir(modulePath)).filter((name) => /^(license|licence|copying|notice)([-_.]|$)/i.test(name));
    const supplemental = SUPPLEMENTAL_LICENSES.get(`${meta.name}@${meta.version}`);
    const readmeText = licenses.length ? undefined : supplemental ? await fs.readFile(path.join(root, supplemental), 'utf8')
      : README_LICENSES.has(`${meta.name}@${meta.version}`) ? await readmeLicense(modulePath) : undefined;
    if (!licenses.length && readmeText === undefined) throw new Error(`Missing license text: ${meta.name}`);
    const source = meta.license === 'MPL-2.0' ? mplSources.sources.find((item) => item.name === meta.name && item.version === meta.version) : undefined;
    if (meta.license === 'MPL-2.0' && (!source || !/^[0-9a-f]{40}$/.test(source.gitHead) || !source.preferredSource.startsWith('https://github.com/'))) {
      throw new Error(`Review preferred MPL source after dependency changes: ${meta.name} ${meta.version}`);
    }
    // A nested dependency ships inside its parent's folder (copied with the parent).
    if (parent === undefined) await copy(relative);
    notices.push(`${meta.name} ${meta.version} (${meta.license})`, `Source archive: ${record.resolved}`);
    if (source) notices.push(`Preferred source code: ${source.preferredSource}`);
    for (const file of licenses) notices.push(`--- ${file} ---`, await fs.readFile(path.join(modulePath, file), 'utf8'));
    if (readmeText !== undefined) notices.push(supplemental ? `--- ${supplemental} (upstream LICENSE) ---` : '--- README.md (License section) ---', readmeText);
    notices.push('');
    inventory.push({ name: meta.name, version: meta.version, license: meta.license, source: record.resolved, integrity: record.integrity,
      ...(source ? { preferredSource: source.preferredSource, gitHead: source.gitHead } : {}) });
  }
  await fs.writeFile(path.join(stage, 'THIRD-PARTY-NOTICES.txt'), notices.join('\n'));
  await fs.writeFile(path.join(stage, 'DEPENDENCIES.json'), JSON.stringify(inventory, null, 2));
  const paths = await packager({
    dir: stage, out: destination, name: pkg.productName, executableName: pkg.productName,
    platform: 'win32', arch: 'x64', electronVersion: pkg.devDependencies.electron,
    icon: path.join(root, 'assets/icons/void-horizon.ico'), asar: true, prune: false,
    overwrite: false, win32metadata: { ProductName: pkg.productName, FileDescription: pkg.description, 'requested-execution-level': 'asInvoker' },
    extraResource: [path.join(stage, 'THIRD-PARTY-NOTICES.txt'), path.join(stage, 'DEPENDENCIES.json')],
  });
  const appDir = paths[0];
  await fs.cp(path.join(root, 'assets/filters'), path.join(appDir, 'resources/filter-notices'), { recursive: true,
    filter: async (file) => (await fs.lstat(file)).isDirectory() || /\/(NOTICE\.md|PROVENANCE\.json)$/.test(file.replaceAll('\\', '/')) });
  await flipFuses(path.join(appDir, `${pkg.productName}.exe`), {
    version: FuseVersion.V1,
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
    [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
    [FuseV1Options.OnlyLoadAppFromAsar]: true,
    [FuseV1Options.GrantFileProtocolExtraPrivileges]: false,
  });
  console.log(`Unsigned ${fixture ? 'fixture' : 'preview'} package: ${appDir}`);
} finally {
  // Only our freshly created staging directory, beneath the verified repository output.
  await fs.rm(stage, { recursive: true, force: true });
}
