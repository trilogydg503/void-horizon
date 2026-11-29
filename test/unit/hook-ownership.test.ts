/**
 * Static guard for Electron's single-listener webRequest semantics: a second
 * `webRequest.onBeforeRequest(...)` anywhere would silently replace Horizon
 * Shield. Only the owning modules may register hooks, IPC handlers, or preloads.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const ROOT = path.join(__dirname, '..', '..', '..');
const SRC = path.join(ROOT, 'src');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return sourceFiles(full);
    }
    return entry.name.endsWith('.ts') ? [full] : [];
  });
}

function filesMatching(pattern: RegExp): string[] {
  return sourceFiles(SRC)
    .filter((file) => pattern.test(fs.readFileSync(file, 'utf8')))
    .map((file) => path.relative(ROOT, file).split(path.sep).join('/'));
}

test('only the policy pipeline registers webRequest listeners', () => {
  assert.deepEqual(filesMatching(/webRequest\s*\.\s*on[A-Z]/), ['src/main/shield/pipeline.ts']);
});

test('only cosmetics and trusted UI register ipcMain handlers', () => {
  assert.deepEqual(filesMatching(/ipcMain\s*\.\s*(handle|on|once)\s*\(/), ['src/main/shield/cosmetics.ts', 'src/main/ui-ipc.ts']);
});

test('only profiles.ts registers preload scripts', () => {
  assert.deepEqual(filesMatching(/registerPreloadScript\s*\(/), ['src/main/profiles.ts']);
});

test('Ghostery enableBlockingInSession is never used', () => {
  assert.deepEqual(filesMatching(/\.\s*enableBlockingInSession\s*\(/), []);
});

test('the Ghostery package is imported only through shield/ghostery.ts', () => {
  assert.deepEqual(filesMatching(/from '@ghostery\/adblocker-electron'/), ['src/main/shield/ghostery.ts']);
});

test('the procedural matcher is imported only by the procedural preload (BUG-142)', () => {
  assert.deepEqual(filesMatching(/from '@ghostery\/adblocker-extended-selectors'/), ['src/main/shield/procedural-preload.ts']);
});

test('the core engine is used only by the off-thread list parser', () => {
  assert.deepEqual(filesMatching(/from '@ghostery\/adblocker'/), ['src/main/shield/parse-worker.ts']);
});

test('only the trusted UI and document viewer protocols serve local pages', () => {
  assert.deepEqual(filesMatching(/protocol\s*\.\s*handle\s*\(/), ['src/main/document-viewer.ts', 'src/main/ui-protocol.ts']);
});

test('Windows opens only a saved viewer copy, a completed download or a mailto: link, after an explicit command', () => {
  assert.deepEqual(filesMatching(/\bshell\s*\.\s*openPath\s*\(/), ['src/main/browser-shell.ts', 'src/main/downloads.ts']);
  const downloadSource = fs.readFileSync(path.join(SRC, 'main/downloads.ts'), 'utf8');
  assert.deepEqual(downloadSource.match(/shell\.openPath\([^)]*\)/g), ['shell.openPath(file)']);
  const programCheck = downloadSource.indexOf('if (opensAsProgram(file))');
  assert.ok(programCheck > 0 && programCheck < downloadSource.indexOf('shell.openPath(file)'));
  assert.deepEqual(filesMatching(/\bopenExternal\s*\(/), ['src/main/browser-shell.ts']);
  const shellSource = fs.readFileSync(path.join(SRC, 'main/browser-shell.ts'), 'utf8');
  assert.deepEqual(shellSource.match(/openExternal\(.*\);/g), ['openExternal(mailtoLink(target.title, target.url));']);
});

test('only main-process code writes the clipboard: Share copies and the page-menu Copy link address', () => {
  assert.deepEqual(filesMatching(/\bclipboard\s*\.\s*write/), ['src/main/browser-shell.ts', 'src/main/text-editing.ts']);
});

test('only the address bar Paste and go reads the clipboard, in main-process code', () => {
  assert.deepEqual(filesMatching(/\bclipboard\s*\.\s*read/), ['src/main/text-editing.ts']);
});

test('list updates use only the update transport for network access', () => {
  assert.deepEqual(filesMatching(/\bnet\s*\.\s*(request|fetch)\s*\(/), ['src/main/shield/update-transport.ts']);
});
