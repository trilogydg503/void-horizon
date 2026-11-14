/** Opt-in third-party cookie blocking: preferences schema 5 and the exact IPC shape. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PreferenceStore } from '../../src/main/preferences';
import { parseCommand } from '../../src/shared/browser';

const folder = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-cookie-pref-'));
const V4 = { schema: 4, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: false, autoUpdateLists: false, disabledLists: ['easyprivacy'] };

test('schema-4 files load with cookie blocking off and are not rewritten until a change; the change saves the current schema', () => {
  const directory = folder(); const file = path.join(directory, 'preferences.json');
  fs.writeFileSync(file, JSON.stringify(V4)); const bytes = fs.readFileSync(file);
  const store = PreferenceStore.open(directory);
  assert.equal(store.values.blockThirdPartyCookies, false); assert.equal(store.notice, ''); assert.deepEqual(fs.readFileSync(file), bytes);
  assert.equal(store.update({ blockThirdPartyCookies: true }), true);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { ...V4, schema: 8, blockThirdPartyCookies: true, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  assert.deepEqual(fs.readFileSync(path.join(directory, 'preferences.backup.json')), bytes);
  assert.equal(PreferenceStore.open(directory).values.blockThirdPartyCookies, true);
  assert.throws(() => store.update({ blockThirdPartyCookies: 'yes' as unknown as boolean }), /Invalid third-party cookie choice/);
});

test('a hostile saved value resets to off and is explained; a newer schema stays untouched and off', () => {
  const directory = folder(); const file = path.join(directory, 'preferences.json');
  fs.writeFileSync(file, JSON.stringify({ ...V4, schema: 5, blockThirdPartyCookies: 'true' }));
  const repaired = PreferenceStore.open(directory);
  assert.equal(repaired.values.blockThirdPartyCookies, false); assert.match(repaired.notice, /third-party cookie choice reset to off/);
  const future = JSON.stringify({ schema: 9, blockThirdPartyCookies: true });
  fs.writeFileSync(file, future);
  assert.equal(PreferenceStore.open(directory).values.blockThirdPartyCookies, false);
  assert.equal(fs.readFileSync(file, 'utf8'), future);
});

test('IPC accepts only an exact boolean choice', () => {
  assert.deepEqual(parseCommand({ action: 'block-third-party-cookies', enabled: true }), { action: 'block-third-party-cookies', enabled: true });
  for (const extra of [{ enabled: 'true' }, { enabled: true, site: 'example.com' }, { enabled: true, switch: '--no-sandbox' }, {}])
    assert.throws(() => parseCommand({ action: 'block-third-party-cookies', ...extra }));
});
