// BUG-142: sandboxed preloads cannot `require` npm packages (only `electron` and a few built-ins).
// After `tsc`, this inlines the unmodified CommonJS files of @ghostery/adblocker-extended-selectors
// (MPL-2.0; exact source link in assets/licenses/MPL-SOURCES.json) into the compiled procedural
// preload. Any other `require` goes to the preload's own `require`. Re-running is a no-op.
//
// Run by `npm run build`; by hand: node scripts/bundle-preloads.mjs
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MARKER = '/* VOID HORIZON preload bundle (scripts/bundle-preloads.mjs) */';
const PACKAGE = '@ghostery/adblocker-extended-selectors';
const target = path.join(root, 'out', 'src', 'main', 'shield', 'procedural-preload.js');

const fail = (message) => { console.error(`bundle-preloads: ${message}`); process.exit(1); };
if (!fs.existsSync(target)) fail(`missing ${path.relative(root, target)}; run tsc first`);
const compiled = fs.readFileSync(target, 'utf8');
if (compiled.startsWith(MARKER)) {
  console.log('bundle-preloads: procedural-preload.js already bundled');
  process.exit(0);
}

const requireFromRoot = createRequire(path.join(root, 'package.json'));
const entry = requireFromRoot.resolve(PACKAGE);
const directory = path.dirname(entry);
const { version, license } = JSON.parse(fs.readFileSync(path.join(directory, '..', '..', 'package.json'), 'utf8'));
if (license !== 'MPL-2.0') fail(`${PACKAGE} licence changed to ${license}; review before bundling`);

// Walk the package's relative requires from its entry. Only flat `./name.js` files are expected.
const files = new Map();
const pending = [path.basename(entry)];
while (pending.length !== 0) {
  const name = pending.pop();
  if (files.has(name)) continue;
  if (!/^[\w-]+\.js$/.test(name)) fail(`unexpected module name ${name}`);
  const source = fs.readFileSync(path.join(directory, name), 'utf8');
  files.set(name, source.replace(/^\/\/# sourceMappingURL=.*$/m, ''));
  for (const match of source.matchAll(/require\("([^"]+)"\)/g)) {
    const request = match[1];
    if (!request.startsWith('./')) fail(`${name} requires ${request}; the matcher must stay dependency-free`);
    pending.push(request.slice(2));
  }
}

const modules = [...files.entries()].sort(([a], [b]) => a.localeCompare(b))
  .map(([name, source]) => `${JSON.stringify(name)}: function (exports, require, module) {\n${source}\n}`).join(',\n');
const preload = compiled.replace(/^\/\/# sourceMappingURL=.*$/m, '');
const bundle = [
  MARKER,
  `/* Contains ${PACKAGE} ${version} (MPL-2.0), unmodified: ${[...files.keys()].sort().join(', ')}. */`,
  '(function (outerRequire, outerModule) {',
  '"use strict";',
  `const sources = {\n${modules}\n};`,
  'const cache = Object.create(null);',
  'function load(name) {',
  '  const file = name.startsWith("./") ? name.slice(2) : name;',
  '  if (cache[file] !== undefined) return cache[file].exports;',
  '  const factory = sources[file];',
  '  if (factory === undefined) throw new Error("bundle: unknown module " + name);',
  '  const module = { exports: {} };',
  '  cache[file] = module;',
  '  factory.call(module.exports, module.exports, load, module);',
  '  return module.exports;',
  '}',
  `const preloadRequire = (name) => name === ${JSON.stringify(PACKAGE)} ? load(${JSON.stringify(path.basename(entry))}) : outerRequire(name);`,
  '(function (exports, require, module) {',
  preload,
  '}).call(outerModule.exports, outerModule.exports, preloadRequire, outerModule);',
  '})(require, typeof module !== "undefined" ? module : { exports: {} });',
  '',
].join('\n');

const temporary = `${target}.tmp`;
fs.writeFileSync(temporary, bundle, 'utf8');
fs.renameSync(temporary, target);
console.log(`bundle-preloads: procedural-preload.js + ${files.size} ${PACKAGE} ${version} modules (${bundle.length} bytes)`);
