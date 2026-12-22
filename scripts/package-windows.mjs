// Unsigned local Windows preview. Stage an allowlist, never the whole repository.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import process from 'node:process';
import console from 'node:console';
import { packager } from '@electron/packager';
import { flipFuses, FuseVersion, FuseV1Options } from '@electron/fuses';
import { LIBRARY_ONLY, productionDependencies, includeDependencyFile, libraryMetadata } from './production-dependencies.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const fixture = process.argv.includes('--fixture');
if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('This milestone builds on Windows x64 only.');
const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(await fs.readFile(path.join(root, 'package-lock.json'), 'utf8'));
const mplSources = JSON.parse(await fs.readFile(path.join(root, 'assets/licenses/MPL-SOURCES.json'), 'utf8'));
const labelArgument = process.argv.find((argument) => argument.startsWith('--build-label='));
const label = labelArgument?.slice('--build-label='.length);
if (label !== undefined && !/^[a-z][a-z0-9-]{0,47}$/.test(label)) throw new Error('Invalid build label; use 1-48 lowercase letters, digits or hyphens, starting with a letter.');
// Update tests only (test/e2e-update): build into an absolute TEMP folder with a given version and release key.
const testOption = (name) => process.argv.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3);
const outDir = testOption('out-dir'); const versionOverride = testOption('version'); const releaseKey = testOption('release-key');
if ((outDir !== undefined || versionOverride !== undefined || releaseKey !== undefined) && (outDir === undefined || !path.isAbsolute(outDir) || label === undefined || fixture)) {
  throw new Error('--out-dir (absolute), --version and --release-key are for update tests: use them with --build-label, never with --fixture.');
}
if (versionOverride !== undefined && !/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(versionOverride)) throw new Error('Invalid --version; use x.y.z.');
const destination = path.join(outDir ?? path.join(root, 'release'), label === undefined ? (fixture ? 'fixture' : pkg.version) : `${label}${fixture ? '-fixture' : ''}`);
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
  'Application code: Copyright (C) 2026 jass3n1337, GPL-3.0-or-later. See resources/VOID-HORIZON-LICENSE.txt.',
  'Application source code: https://github.com/trilogydg503/void-horizon',
  'The rest of this file covers unmodified third-party dependencies, which keep their own licenses.',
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
    name: pkg.name, productName: pkg.productName, version: versionOverride ?? pkg.version, description: pkg.description,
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
  // The owner's release public key (docs/UPDATES.md): installed copies verify app updates with it.
  if (await fs.access(path.join(root, 'assets/update/release-public-key.pem')).then(() => true, () => false)) await copy('assets/update/release-public-key.pem');
  else console.log('No release key yet (npm run release:keygen): this package cannot verify app updates.');
  // Update tests only: a temporary key replaces the owner's in this package.
  if (releaseKey !== undefined) {
    await fs.mkdir(path.join(stage, 'assets/update'), { recursive: true });
    await fs.copyFile(path.resolve(releaseKey), path.join(stage, 'assets/update/release-public-key.pem'));
  }
  const provenance = JSON.parse(await fs.readFile(path.join(root, 'assets/filters/PROVENANCE.json'), 'utf8'));
  await copy('assets/filters/PROVENANCE.json');
  await copy('assets/filters/NOTICE.md');
  for (const list of provenance.lists) {
    await copy(`assets/filters/${list.file}`);
    // BUG-143: a list published under its own licence text (uBlock filters, GPL-3.0) ships with it.
    if (list.licenseFile !== undefined) {
      if (!/^[a-z0-9][a-z0-9-]{0,63}-LICENSE\.txt$/.test(list.licenseFile)) throw new Error(`Unsafe licence file name: ${list.licenseFile}`);
      await copy(`assets/filters/${list.licenseFile}`);
    }
  }
  if (fixture) {
    await copy('out/test/packaged/native.js');
    await copy('out/test/packaged/daily-features.js');
    await copy('out/test/viewer-save-history/checks.js');
    await copy('out/test/packaged/private-storage.js');
    await copy('out/test/packaged/frame-cosmetics.js');
    await copy('out/test/packaged/player.js');
    await copy('out/test/harness.js');
    await copy('out/test/fixtures', undefined, jsOnly);
    await copy('out/test/download-folder/checks.js');
    await copy('out/test/blob-popups/checks.js');
    await copy('out/test/text-editing/checks.js');
    await copy('out/test/capture.js');
  }
  // Reviewed library-only dependency edges; nested packages are copied separately.
  const needed = productionDependencies(pkg, lock);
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
    // Never recursively copy an unreviewed nested dependency with its parent.
    await copy(relative, relative, (file) => includeDependencyFile(meta.name, path.relative(modulePath, file)));
    const review = LIBRARY_ONLY[meta.name];
    if (review) {
      await fs.writeFile(path.join(stage, relative, 'package.json'), JSON.stringify(libraryMetadata(meta), null, 2));
      notices.push(`${meta.name}: library-only packaging; ${review.cliFile} and its ${review.cliDependency} CLI dependency omitted. Staged package metadata reflects this; library code is unmodified.`);
    }
    notices.push(`${meta.name} ${meta.version} (${meta.license})`, `Source archive: ${record.resolved}`);
    if (source) notices.push(`Preferred source code: ${source.preferredSource}`);
    for (const file of licenses) notices.push(`--- ${file} ---`, await fs.readFile(path.join(modulePath, file), 'utf8'));
    if (readmeText !== undefined) notices.push(supplemental ? `--- ${supplemental} (upstream LICENSE) ---` : '--- README.md (License section) ---', readmeText);
    notices.push('');
    inventory.push({ name: meta.name, version: meta.version, license: meta.license, source: record.resolved, integrity: record.integrity,
      ...(source ? { preferredSource: source.preferredSource, gitHead: source.gitHead } : {}),
      ...(review ? { excludedCliDependencies: [review.cliDependency] } : {}) });
  }
  await fs.writeFile(path.join(stage, 'THIRD-PARTY-NOTICES.txt'), notices.join('\n'));
  await fs.writeFile(path.join(stage, 'DEPENDENCIES.json'), JSON.stringify(inventory, null, 2));
  // Named apart from Electron's own LICENSE, which sits beside the executable.
  await copy('LICENSE', 'VOID-HORIZON-LICENSE.txt');
  const paths = await packager({
    dir: stage, out: destination, name: pkg.productName, executableName: pkg.productName,
    platform: 'win32', arch: 'x64', electronVersion: pkg.devDependencies.electron,
    icon: path.join(root, 'assets/icons/void-horizon.ico'), asar: true, prune: false,
    overwrite: false, win32metadata: { ProductName: pkg.productName, FileDescription: pkg.description, 'requested-execution-level': 'asInvoker' },
    extraResource: [path.join(stage, 'THIRD-PARTY-NOTICES.txt'), path.join(stage, 'DEPENDENCIES.json'), path.join(stage, 'VOID-HORIZON-LICENSE.txt'), path.join(root, 'scripts/update-helper.ps1')],
  });
  const appDir = paths[0];
  await fs.cp(path.join(root, 'assets/filters'), path.join(appDir, 'resources/filter-notices'), { recursive: true,
    filter: async (file) => (await fs.lstat(file)).isDirectory() || /\/(NOTICE\.md|PROVENANCE\.json|[a-z0-9-]+-LICENSE\.txt)$/.test(file.replaceAll('\\', '/')) });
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
