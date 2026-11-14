import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chosenDownloadFolder, isDownloadFolderPath } from '../../src/main/download-folder';
import { DEFAULT_PREFERENCES, PREFERENCES_SCHEMA, PreferenceStore } from '../../src/main/preferences';
import { parseCommand } from '../../src/shared/browser';

test('download folder IPC accepts only native-choose/reset actions without renderer paths or owners', () => {
  for (const action of ['download-folder-choose', 'download-folder-reset']) {
    assert.deepEqual(parseCommand({ action }), { action });
    for (const extra of [{ path: 'C:\\Windows' }, { owner: 1 }, { folder: null }, { enabled: true }])
      assert.throws(() => parseCommand({ action, ...extra }));
  }
});

test('saved folder shape excludes relative, network, device, stream, URL and spoofing paths', () => {
  for (const good of ['C:\\Downloads\\VOID HORIZON', 'D:\\files with spaces\\音乐', 'C:/Downloads']) assert.equal(isDownloadFolderPath(good), true, good);
  for (const bad of ['', null, 3, 'C:relative', '\\relative', '\\\\server\\share', '\\\\?\\C:\\files', 'https://example.com/',
    'C:\\dir:stream', 'C:\\file\u202e.exe', 'C:\\line\nfeed', 'C:\\' + 'a'.repeat(4096)]) assert.equal(isDownloadFolderPath(bad), false, String(bad));
});

test('folder validation resolves a real writable directory without creating missing paths or accepting files', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-folder-path-'));
  try {
    assert.equal(chosenDownloadFolder(root), fs.realpathSync(root));
    fs.writeFileSync(path.join(root, 'file.txt'), 'fixture');
    assert.throws(() => chosenDownloadFolder(path.join(root, 'file.txt')), /unavailable/);
    const missing = path.join(root, 'missing');
    assert.throws(() => chosenDownloadFolder(missing), /unavailable/);
    assert.equal(fs.existsSync(missing), false);
    const junction = path.join(root, 'linked');
    fs.symlinkSync(root, junction, 'junction');
    assert.throws(() => chosenDownloadFolder(junction), /unavailable/);
    fs.unlinkSync(junction);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('schema 5 migrates on save with a backup; Unicode download folder and reset survive restart', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-folder-prefs-')); const file = path.join(root, 'preferences.json');
  try {
    const v5: Record<string, unknown> = { ...DEFAULT_PREFERENCES }; delete v5['downloadFolder']; delete v5['removeYouTubeVideoAds']; delete v5['theme']; delete v5['forceDarkPages'];
    fs.writeFileSync(file, JSON.stringify({ schema: 5, ...v5 })); const original = fs.readFileSync(file);
    const store = PreferenceStore.open(root);
    assert.equal(store.values.downloadFolder, null); assert.deepEqual(fs.readFileSync(file), original);
    assert.equal(store.update({ downloadFolder: 'D:\\Files with spaces\\音乐' }), true);
    assert.deepEqual(fs.readFileSync(path.join(root, 'preferences.backup.json')), original);
    assert.equal((JSON.parse(fs.readFileSync(file, 'utf8')) as { schema: number }).schema, PREFERENCES_SCHEMA);
    assert.equal(PreferenceStore.open(root).values.downloadFolder, 'D:\\Files with spaces\\音乐');
    assert.equal(store.update({ downloadFolder: null }), true);
    assert.equal(PreferenceStore.open(root).values.downloadFolder, null);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('invalid saved folders repair visibly, unavailable valid paths stay saved, and newer schemas stay untouched', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-folder-prefs-')); const file = path.join(root, 'preferences.json');
  try {
    fs.writeFileSync(file, JSON.stringify({ schema: 8, ...DEFAULT_PREFERENCES, downloadFolder: '\\\\server\\share' }));
    const store = PreferenceStore.open(root);
    assert.equal(store.values.downloadFolder, null); assert.match(store.notice, /default download folder reset/);
    assert.throws(() => store.update({ downloadFolder: 'relative' }), /Invalid download folder/);
    const missing = 'Z:\\absent-drive-fixture'; store.update({ downloadFolder: missing });
    assert.equal(PreferenceStore.open(root).values.downloadFolder, missing);
    fs.writeFileSync(file, JSON.stringify({ schema: 9, downloadFolder: missing })); const future = fs.readFileSync(file);
    assert.equal(PreferenceStore.open(root).update({ downloadFolder: null }), false);
    assert.deepEqual(fs.readFileSync(file), future);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
