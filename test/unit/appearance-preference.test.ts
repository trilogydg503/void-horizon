/** Appearance: theme and "Force dark mode on light websites" are preferences schema 8 with exact IPC shapes. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DEFAULT_PREFERENCES, PREFERENCES_SCHEMA, PreferenceStore } from '../../src/main/preferences';
import { isAppTheme, parseCommand } from '../../src/shared/browser';

const folder = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-appearance-pref-'));
const V7 = { schema: 7, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: false,
  autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: true };

test('defaults are Dark and off; schema-7 files read that way without a notice or rewrite; a change saves schema 8', () => {
  assert.equal(PREFERENCES_SCHEMA, 8);
  assert.equal(DEFAULT_PREFERENCES.theme, 'dark'); assert.equal(DEFAULT_PREFERENCES.forceDarkPages, false);
  const directory = folder(); const file = path.join(directory, 'preferences.json');
  try {
    fs.writeFileSync(file, JSON.stringify(V7)); const bytes = fs.readFileSync(file);
    const store = PreferenceStore.open(directory);
    assert.equal(store.values.theme, 'dark'); assert.equal(store.values.forceDarkPages, false);
    assert.equal(store.values.removeYouTubeVideoAds, true);
    assert.equal(store.notice, ''); assert.deepEqual(fs.readFileSync(file), bytes);
    assert.equal(store.update({ theme: 'light', forceDarkPages: true }), true);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { ...V7, schema: 8, theme: 'light', forceDarkPages: true });
    assert.deepEqual(fs.readFileSync(path.join(directory, 'preferences.backup.json')), bytes);
    const reopened = PreferenceStore.open(directory);
    assert.equal(reopened.values.theme, 'light'); assert.equal(reopened.values.forceDarkPages, true);
    assert.equal(reopened.update({ theme: 'system' }), true);
    assert.equal(PreferenceStore.open(directory).values.theme, 'system');
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('invalid choices are refused on update and repaired with a notice on load', () => {
  const directory = folder(); const file = path.join(directory, 'preferences.json');
  try {
    const store = PreferenceStore.open(directory);
    assert.throws(() => store.update({ theme: 'sepia' as unknown as 'dark' }), /Invalid theme/);
    assert.throws(() => store.update({ forceDarkPages: 'yes' as unknown as boolean }), /Invalid force-dark choice/);
    assert.equal(store.values.theme, 'dark');
    fs.writeFileSync(file, JSON.stringify({ ...V7, schema: 8, theme: '<script>', forceDarkPages: 1 }));
    const repaired = PreferenceStore.open(directory);
    assert.equal(repaired.values.theme, 'dark'); assert.equal(repaired.values.forceDarkPages, false);
    assert.match(repaired.notice, /theme reset to Dark/); assert.match(repaired.notice, /force dark mode on light websites reset to off/);
    // A schema-7 file carrying the new keys early: unknown, ignored, defaults kept.
    fs.writeFileSync(file, JSON.stringify({ ...V7, theme: 'light', forceDarkPages: true }));
    const early = PreferenceStore.open(directory);
    assert.equal(early.values.theme, 'dark'); assert.equal(early.values.forceDarkPages, false);
    assert.match(early.notice, /2 unknown setting\(s\) ignored/);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('appearance commands have exact shapes', () => {
  for (const theme of ['dark', 'light', 'system'] as const) {
    assert.equal(isAppTheme(theme), true);
    assert.deepEqual(parseCommand({ action: 'appearance-theme', theme }), { action: 'appearance-theme', theme });
  }
  assert.deepEqual(parseCommand({ action: 'force-dark-pages', enabled: true }), { action: 'force-dark-pages', enabled: true });
  for (const hostile of [
    { action: 'appearance-theme', theme: 'Dark' }, { action: 'appearance-theme', theme: 1 }, { action: 'appearance-theme' },
    { action: 'appearance-theme', theme: 'dark', extra: true }, { action: 'force-dark-pages', enabled: 'true' },
    { action: 'force-dark-pages' }, { action: 'force-dark-pages', enabled: true, id: 1 },
  ]) assert.throws(() => parseCommand(hostile), /Invalid command payload/);
  for (const value of ['', 'DARK', null, undefined, {}, 'auto']) assert.equal(isAppTheme(value), false);
});
