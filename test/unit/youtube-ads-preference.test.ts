/** BUG-128: "Remove YouTube video ads" is preferences schema 7, on by default since 2026-12-16 (owner decision),
 * with an exact IPC shape. A saved choice, on or off, is kept. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { applyShieldPreferences, DEFAULT_PREFERENCES, PREFERENCES_SCHEMA, PreferenceStore, type PreferenceProfile } from '../../src/main/preferences';
import { SiteExceptions } from '../../src/main/shield/exceptions';
import { parseCommand, type ShieldStatus } from '../../src/shared/browser';

const folder = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-youtube-pref-'));
const V6 = { schema: 6, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: false,
  autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null };

test('defaults and schema-6 files read as on, without a notice or a rewrite; turning it off saves and stays off', () => {
  assert.ok(PREFERENCES_SCHEMA >= 7); assert.equal(DEFAULT_PREFERENCES.removeYouTubeVideoAds, true);
  const directory = folder(); const file = path.join(directory, 'preferences.json');
  fs.writeFileSync(file, JSON.stringify(V6)); const bytes = fs.readFileSync(file);
  const store = PreferenceStore.open(directory);
  assert.equal(store.values.removeYouTubeVideoAds, true); assert.equal(store.notice, ''); assert.deepEqual(fs.readFileSync(file), bytes);
  assert.equal(store.update({ removeYouTubeVideoAds: false }), true);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { ...V6, schema: 8, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  assert.equal(PreferenceStore.open(directory).values.removeYouTubeVideoAds, false);
  assert.equal(store.update({ removeYouTubeVideoAds: true }), true);
  assert.equal(PreferenceStore.open(directory).values.removeYouTubeVideoAds, true);
  assert.throws(() => store.update({ removeYouTubeVideoAds: 'on' as unknown as boolean }), /Invalid YouTube video ad choice/);
});

test('a schema-6 file carrying the key early counts it as unknown and reads the default (on)', () => {
  const directory = folder();
  fs.writeFileSync(path.join(directory, 'preferences.json'), JSON.stringify({ ...V6, removeYouTubeVideoAds: false }));
  const store = PreferenceStore.open(directory);
  assert.equal(store.values.removeYouTubeVideoAds, true); assert.match(store.notice, /1 unknown setting\(s\) ignored/);
});

test('a saved Off from before the default changed loads as off, without a notice or a rewrite', () => {
  const directory = folder(); const file = path.join(directory, 'preferences.json');
  for (const schema of [7, 8]) {
    fs.writeFileSync(file, JSON.stringify({ ...V6, schema, removeYouTubeVideoAds: false, ...(schema === 8 ? { theme: 'dark', forceDarkPages: false } : {}) }));
    const bytes = fs.readFileSync(file); const store = PreferenceStore.open(directory);
    assert.equal(store.values.removeYouTubeVideoAds, false, `schema ${schema}`); assert.equal(store.notice, ''); assert.deepEqual(fs.readFileSync(file), bytes);
  }
});

test('a hostile saved value resets to the default (on) and is explained; a newer schema stays untouched', () => {
  const directory = folder(); const file = path.join(directory, 'preferences.json');
  fs.writeFileSync(file, JSON.stringify({ ...V6, schema: 7, removeYouTubeVideoAds: 'true' }));
  const repaired = PreferenceStore.open(directory);
  assert.equal(repaired.values.removeYouTubeVideoAds, true); assert.match(repaired.notice, /YouTube video ad removal reset to on/);
  const future = JSON.stringify({ schema: 9, removeYouTubeVideoAds: false });
  fs.writeFileSync(file, future);
  assert.equal(PreferenceStore.open(directory).values.removeYouTubeVideoAds, true);
  assert.equal(fs.readFileSync(file, 'utf8'), future);
});

test('the saved choice reaches the normal pipeline even while Shield is unprotected; private profiles are refused', () => {
  const directory = folder();
  const store = PreferenceStore.open(directory); store.update({ removeYouTubeVideoAds: false });
  const unprotected: ShieldStatus = { state: 'unprotected', lists: [], detail: 'fixture' };
  for (const status of [undefined, unprotected]) {
    const calls: boolean[] = [];
    const profile: PreferenceProfile = { kind: 'normal', pipeline: { exceptions: new SiteExceptions(), protectionStatus: status,
      setMode: () => assert.fail('no mode change'), setRemoveYouTubeVideoAds: (enabled) => { calls.push(enabled); } } };
    applyShieldPreferences(profile, store);
    assert.deepEqual(calls, [false]);
  }
  const privateProfile: PreferenceProfile = { kind: 'private', pipeline: { exceptions: new SiteExceptions(), protectionStatus: undefined,
    setMode: () => undefined, setRemoveYouTubeVideoAds: () => assert.fail('private profiles never read saved choices') } };
  assert.throws(() => applyShieldPreferences(privateProfile, store), /Private profiles never use saved preferences/);
});

test('IPC accepts only an exact boolean choice', () => {
  for (const enabled of [true, false]) assert.deepEqual(parseCommand({ action: 'youtube-video-ads', enabled }), { action: 'youtube-video-ads', enabled });
  for (const extra of [{ enabled: 'true' }, { enabled: 1 }, { enabled: true, site: 'youtube.com' }, {}])
    assert.throws(() => parseCommand({ action: 'youtube-video-ads', ...extra }));
});
