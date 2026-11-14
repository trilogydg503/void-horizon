import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { ShieldMode, ShieldStatus } from '../../src/shared/browser';
import {
  applyShieldPreferences, DEFAULT_PREFERENCES, isSiteKey, MAX_PREFERENCES_BYTES, MAX_SAVED_EXCEPTIONS,
  PREFERENCES_BACKUP, PREFERENCES_FILE, PreferenceStore, type PreferenceProfile,
} from '../../src/main/preferences';
import { SiteExceptions } from '../../src/main/shield/exceptions';

function folder(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-preferences-'));
}
const mainFile = (directory: string): string => path.join(directory, PREFERENCES_FILE);
const backupFile = (directory: string): string => path.join(directory, PREFERENCES_BACKUP);
const read = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8'));
const aside = (directory: string, kind: string): string[] => fs.readdirSync(directory).filter((entry) => entry.startsWith(`preferences.${kind}-`));
function write(directory: string, value: unknown, file = mainFile(directory)): void {
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
}
const VALID = { schema: 1, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'] };

test('a first run uses protected defaults and writes nothing until a choice is made', () => {
  const directory = folder();
  const store = PreferenceStore.open(directory);
  assert.equal(store.outcome, 'defaults');
  assert.deepEqual(store.values, DEFAULT_PREFERENCES);
  assert.equal(store.notice, '');
  assert.equal(store.persistent, true);
  assert.deepEqual(fs.readdirSync(directory), []);
});

test('choices round-trip as versioned JSON and the replaced valid file becomes the backup', () => {
  const directory = folder();
  const store = PreferenceStore.open(directory);
  assert.equal(store.update({ searchProvider: 'bing' }), true);
  assert.deepEqual(read(mainFile(directory)), { schema: 8, searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  assert.equal(fs.existsSync(backupFile(directory)), false);
  assert.equal(store.update({ shieldMode: 'strict', siteExceptions: ['example.com', 'bbc.co.uk', 'example.com'] }), true);
  assert.deepEqual(read(mainFile(directory)), { schema: 8, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  assert.deepEqual(read(backupFile(directory)), { schema: 8, searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  // No temporary file is left behind; a reopened store sees exactly the saved choices.
  assert.deepEqual(fs.readdirSync(directory).sort(), [PREFERENCES_BACKUP, PREFERENCES_FILE]);
  const reopened = PreferenceStore.open(directory);
  assert.equal(reopened.outcome, 'loaded');
  assert.deepEqual(reopened.values, { searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  assert.equal(reopened.notice, '');
});

test('a schema-1 file loads with Ask off; the first save writes the current schema and keeps schema 1 as the backup', () => {
  const directory = folder();
  write(directory, VALID);
  const original = fs.readFileSync(mainFile(directory));
  const store = PreferenceStore.open(directory);
  assert.equal(store.outcome, 'loaded');
  assert.equal(store.notice, '');
  assert.deepEqual(store.values, { searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  assert.deepEqual(fs.readFileSync(mainFile(directory)), original); // loading never rewrites
  assert.equal(store.update({ askDownloadDestination: true }), true);
  assert.deepEqual(read(mainFile(directory)), { schema: 8, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'], askDownloadDestination: true, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  assert.deepEqual(fs.readFileSync(backupFile(directory)), original);
  assert.equal(PreferenceStore.open(directory).values.askDownloadDestination, true);
  // A damaged schema-2 file recovers from the schema-1 backup with Ask off.
  write(directory, '{"schema":2,');
  const restored = PreferenceStore.open(directory);
  assert.equal(restored.outcome, 'restored-backup');
  assert.equal(restored.values.shieldMode, 'strict');
  assert.equal(restored.values.askDownloadDestination, false);
  // An invalid choice is repaired to the default folder; Ask is never a schema-1 key.
  for (const [record, problem] of [[{ ...VALID, schema: 2, askDownloadDestination: 'C:\\Windows' }, /download location choice reset/], [{ ...VALID, askDownloadDestination: true }, /unknown setting/]] as const) {
    const other = folder(); write(other, record);
    const repaired = PreferenceStore.open(other);
    assert.equal(repaired.outcome, 'repaired');
    assert.equal(repaired.values.askDownloadDestination, false);
    assert.match(repaired.notice, problem);
  }
  assert.throws(() => store.update({ askDownloadDestination: 'yes' as unknown as boolean }), /Invalid download choice/);
});

test('site keys must be exactly what siteOf derives; look-alikes and paths are rejected', () => {
  for (const good of ['example.com', 'bbc.co.uk', 'alice.github.io', '127.0.0.1', '::1', 'xn--bcher-kva.example', 'site.localhost'])
    assert.equal(isSiteKey(good), true, good);
  for (const bad of ['', 'Example.com', 'www.example.com', 'example.com.attacker.test', 'example.com:8080', 'user@example.com',
    'example.com/path', '../evil', 'a b', '<img src=x>', 'Bücher.example', '[::1]', 'x'.repeat(254), 42, null, undefined, ['example.com']])
    assert.equal(isSiteKey(bad), false, String(bad));
});

test('hostile or invalid fields are dropped, the original is kept aside and Balanced protection is the fallback', () => {
  const directory = folder();
  const hostile = {
    schema: 1, searchProvider: 'https://attacker.example/?q=', shieldMode: 'off', extra: { script: 'alert(1)' },
    siteExceptions: ['example.com', 'example.com.attacker.test', '../../Windows', '<img src=x onerror=alert(1)>', 'EXAMPLE.org', 'example.com', 7],
  };
  write(directory, hostile);
  const original = fs.readFileSync(mainFile(directory));
  const store = PreferenceStore.open(directory);
  assert.equal(store.outcome, 'repaired');
  assert.deepEqual(store.values, { searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: ['example.com'], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  assert.match(store.notice, /unknown setting/);
  assert.match(store.notice, /Shield mode reset to Balanced/);
  assert.match(store.notice, /6 invalid, duplicate or excess site exception/);
  const kept = aside(directory, 'repaired');
  assert.equal(kept.length, 1);
  assert.deepEqual(fs.readFileSync(path.join(directory, kept[0]!)), original);
  assert.deepEqual(read(mainFile(directory)), { schema: 8, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: ['example.com'], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  // The damaged file never becomes the "known-good" backup.
  assert.equal(fs.existsSync(backupFile(directory)), false);
  assert.equal(PreferenceStore.open(directory).notice, '');
});

test('too many saved exceptions are capped at the runtime bound', () => {
  const directory = folder();
  const sites = Array.from({ length: MAX_SAVED_EXCEPTIONS + 5 }, (_, index) => `site${String(index).padStart(4, '0')}.example`);
  write(directory, { ...VALID, siteExceptions: sites });
  const store = PreferenceStore.open(directory);
  assert.equal(store.outcome, 'repaired');
  assert.equal(store.values.siteExceptions.length, MAX_SAVED_EXCEPTIONS);
  const exceptions = new SiteExceptions();
  for (const site of store.values.siteExceptions) exceptions.set(site, true);
  assert.equal(exceptions.size, MAX_SAVED_EXCEPTIONS);
});

test('an unreadable file restores the previous saved copy and keeps the unreadable bytes', () => {
  const directory = folder();
  const store = PreferenceStore.open(directory);
  store.update({ searchProvider: 'bing', siteExceptions: ['example.com'] });
  store.update({ shieldMode: 'strict' });
  write(directory, '{"schema":1,"searchProvider":"bing"'); // truncated write
  const reopened = PreferenceStore.open(directory);
  assert.equal(reopened.outcome, 'restored-backup');
  assert.deepEqual(reopened.values, { searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: ['example.com'], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  assert.match(reopened.notice, /could not be read \(not valid UTF-8 JSON\)\. The previous saved copy was restored/);
  const kept = aside(directory, 'unreadable');
  assert.equal(kept.length, 1);
  assert.equal(fs.readFileSync(path.join(directory, kept[0]!), 'utf8'), '{"schema":1,"searchProvider":"bing"');
  assert.deepEqual(read(mainFile(directory)), { schema: 8, searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: ['example.com'], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
});

test('unreadable file and backup reset to protected defaults and explain it', () => {
  for (const damage of ['\u0000\u0001garbage', '[1,2,3]', '{"schema":"1"}', '{"schema":0}', Buffer.from([0xff, 0xfe, 0x7b, 0x7d]), 'x'.repeat(MAX_PREFERENCES_BYTES + 1)]) {
    const directory = folder();
    fs.writeFileSync(mainFile(directory), damage);
    write(directory, 'not json either', backupFile(directory));
    const store = PreferenceStore.open(directory);
    assert.equal(store.outcome, 'reset');
    assert.deepEqual(store.values, DEFAULT_PREFERENCES);
    assert.match(store.notice, /no usable backup exists\. Defaults are in use: Balanced protection, no site exceptions/);
    assert.equal(aside(directory, 'unreadable').length, 1);
    assert.deepEqual(read(mainFile(directory)), { schema: 8, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  }
});

test('a file from a newer schema is left untouched and nothing is saved', () => {
  const directory = folder();
  const future = JSON.stringify({ schema: 9, searchProvider: 'bing', newThing: true });
  write(directory, future);
  const store = PreferenceStore.open(directory);
  assert.equal(store.outcome, 'newer');
  assert.deepEqual(store.values, DEFAULT_PREFERENCES);
  assert.equal(store.persistent, false);
  assert.match(store.notice, /newer VOID HORIZON \(schema 9\)/);
  assert.equal(store.update({ shieldMode: 'strict' }), false);
  assert.equal(store.values.shieldMode, 'strict'); // applies for this session only
  assert.equal(fs.readFileSync(mainFile(directory), 'utf8'), future);
  assert.deepEqual(fs.readdirSync(directory), [PREFERENCES_FILE]);
});

test('a failed write keeps the session choice, reports it and leaves no temporary file', () => {
  const directory = folder();
  const store = PreferenceStore.open(directory);
  fs.mkdirSync(mainFile(directory)); // a directory where the file must go: rename fails
  assert.equal(store.update({ searchProvider: 'bing' }), false);
  assert.equal(store.values.searchProvider, 'bing');
  assert.equal(store.persistent, false);
  assert.match(store.notice, /could not be saved \(\w+\)\. Changes apply to this session only/);
  assert.deepEqual(fs.readdirSync(directory), [PREFERENCES_FILE]);
  fs.rmdirSync(mainFile(directory));
  assert.equal(store.update({ searchProvider: 'duckduckgo' }), true);
  assert.equal(store.persistent, true);
  assert.equal(store.notice, '');
});

test('a damaged file that cannot be copied aside is never replaced', () => {
  // Windows ACL/read-only tricks do not reliably stop copies, so inject the failure.
  const realCopy = fs.copyFileSync;
  fs.copyFileSync = (source: fs.PathLike, target: fs.PathLike, mode?: number) => {
    if (path.basename(String(target)).startsWith('preferences.unreadable-')) throw Object.assign(new Error('denied'), { code: 'EACCES' });
    realCopy(source, target, mode);
  };
  try {
    const directory = folder();
    write(directory, '{"schema":1,"broken":');
    const store = PreferenceStore.open(directory);
    assert.equal(store.outcome, 'reset');
    assert.deepEqual(store.values, DEFAULT_PREFERENCES);
    assert.equal(store.persistent, false);
    assert.match(store.notice, /could not be copied aside \(EACCES\), so it was left unchanged and changes in this session are not saved/);
    assert.equal(store.update({ searchProvider: 'bing' }), false);
    assert.equal(fs.readFileSync(mainFile(directory), 'utf8'), '{"schema":1,"broken":');
    assert.deepEqual(fs.readdirSync(directory), [PREFERENCES_FILE]);
  } finally {
    fs.copyFileSync = realCopy;
  }
});

test('repeated recoveries keep only the newest five copies aside', () => {
  const directory = folder();
  for (let run = 0; run < 8; run++) {
    write(directory, `broken ${run}`);
    PreferenceStore.open(directory);
  }
  const kept = aside(directory, 'unreadable').sort();
  assert.equal(kept.length, 5);
  assert.equal(fs.readFileSync(path.join(directory, kept.at(-1)!), 'utf8'), 'broken 7');
});

function fakeProfile(kind: 'normal' | 'private', status: ShieldStatus | undefined): PreferenceProfile & { modes: ShieldMode[]; youtube: boolean[] } {
  const modes: ShieldMode[] = [], youtube: boolean[] = [];
  return { kind, modes, youtube, pipeline: { exceptions: new SiteExceptions(), protectionStatus: status, setMode: (mode) => { modes.push(mode); },
    setRemoveYouTubeVideoAds: (enabled) => { youtube.push(enabled); } } };
}
const ACTIVE: ShieldStatus = { state: 'active', lists: [], detail: '', mode: 'balanced', strictAvailable: true, strictError: '' };

test('saved Shield choices apply to the normal profile; private profiles are refused', () => {
  const directory = folder();
  write(directory, VALID);
  const store = PreferenceStore.open(directory);
  const normal = fakeProfile('normal', ACTIVE);
  applyShieldPreferences(normal, store);
  assert.deepEqual(normal.modes, ['strict']);
  assert.equal(normal.pipeline.exceptions.has('example.com'), true);
  assert.equal(normal.pipeline.exceptions.has('bbc.co.uk'), true);
  assert.equal(store.notice, '');
  const privateProfile = fakeProfile('private', ACTIVE);
  assert.throws(() => applyShieldPreferences(privateProfile, store), /Private profiles never use saved preferences/);
  assert.equal(privateProfile.pipeline.exceptions.size, 0);
});

test('saved Strict that is unavailable keeps Balanced, explains it and keeps the saved choice', () => {
  const directory = folder();
  write(directory, VALID);
  const store = PreferenceStore.open(directory);
  const profile = fakeProfile('normal', { ...ACTIVE, strictAvailable: false, strictError: 'optional list is corrupt' });
  applyShieldPreferences(profile, store);
  assert.deepEqual(profile.modes, []);
  assert.equal(profile.pipeline.exceptions.size, 2);
  assert.match(store.notice, /saved Strict mode is unavailable \(optional list is corrupt\)\. Balanced protection is active/);
  store.update({ siteExceptions: [] });
  assert.equal((read(mainFile(directory)) as { shieldMode: string }).shieldMode, 'strict');
});

test('saved Shield choices are not applied while Shield is off', () => {
  const directory = folder();
  write(directory, VALID);
  const store = PreferenceStore.open(directory);
  const profile = fakeProfile('normal', { state: 'unprotected', lists: [], detail: 'lists failed' });
  applyShieldPreferences(profile, store);
  assert.deepEqual(profile.modes, []);
  assert.equal(profile.pipeline.exceptions.size, 0);
  assert.match(store.notice, /kept but not applied while Shield is off/);
});
