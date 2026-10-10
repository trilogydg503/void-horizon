import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { MAX_SESSION_TABS, SESSION_FILE, SESSION_SAVE_DELAY_MS, SessionStore, sessionUrl } from '../../src/main/session-restore';

const folder = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-restore-unit-'));
const entry = (url: string, title = 'Page'): { url: string; title: string } => ({ url, title });

test('session targets never search, accept credentials, local protocols or special networks', () => {
  assert.equal(sessionUrl('https://example.com/a?q=1#hash'), 'https://example.com/a?q=1#hash');
  assert.equal(sessionUrl('about:blank'), 'about:blank');
  for (const url of ['search words', 'hidden.onion', 'https://hidden.onion/', 'http://hidden.i2p./',
    'file:///C:/secret', 'void://browser/index.html', 'javascript:alert(1)', 'data:text/html,x',
    'https://user:password@example.com/', `https://example.com/${'x'.repeat(4096)}`,
    `https://example.com/${'☀'.repeat(500)}`]) assert.equal(sessionUrl(url), undefined, url);
});

test('ordered tabs and active index persist atomically; duplicate URLs and blank tabs survive', async () => {
  const directory = folder(); const store = SessionStore.open(directory);
  assert.deepEqual(fs.readdirSync(directory), []);
  store.update([entry('https://one.test/', '<img src=x>One\u202e'), entry('about:blank'), entry('https://one.test/')], 2);
  assert.deepEqual(fs.readdirSync(directory), []);
  await new Promise((resolve) => setTimeout(resolve, SESSION_SAVE_DELAY_MS + 100));
  const saved = fs.readFileSync(path.join(directory, SESSION_FILE), 'utf8');
  const restarted = SessionStore.open(directory);
  assert.equal(restarted.snapshot.activeIndex, 2);
  assert.deepEqual(restarted.snapshot.tabs.map((tab) => tab.url), ['https://one.test/', 'about:blank', 'https://one.test/']);
  assert.equal(restarted.snapshot.tabs[0]!.title, '<img src=x>One');
  assert.deepEqual(fs.readdirSync(directory), [SESSION_FILE]);
  restarted.update(restarted.snapshot.tabs, 2); restarted.flush();
  assert.equal(fs.readFileSync(path.join(directory, SESSION_FILE), 'utf8'), saved);
  restarted.update([entry('https://one.test/')], 0); restarted.flush();
  assert.equal(SessionStore.open(directory).snapshot.tabs.length, 1);
});

test('damaged, hostile, oversized or non-UTF8 sessions start empty and preserve the original', () => {
  const invalid = [Buffer.from('broken'), Buffer.from([0xff, 0xfe]), Buffer.alloc(2 * 1024 * 1024 + 1),
    ...[
      { schema: 1, tabs: [entry('https://hidden.onion/')], activeIndex: 0 },
      { schema: 1, tabs: [entry('https://user:pw@example.com/')], activeIndex: 0 },
      { schema: 1, tabs: [entry('https://x.test/')], activeIndex: 9 },
      { schema: 1, tabs: [entry('https://x.test/', 'Bad\u0000title')], activeIndex: 0 },
      { schema: 1, tabs: [entry('https://x.test/')], activeIndex: 0, extra: true },
    ].map((value) => Buffer.from(JSON.stringify(value)))];
  for (const bytes of invalid) {
    const directory = folder(); const file = path.join(directory, SESSION_FILE); fs.writeFileSync(file, bytes);
    const store = SessionStore.open(directory);
    assert.deepEqual(store.snapshot.tabs, []);
    assert.match(store.notice, /Starting with one new tab/);
    const aside = fs.readdirSync(directory).find((name) => name.startsWith('session.unreadable-'))!;
    assert.deepEqual(fs.readFileSync(path.join(directory, aside)), bytes);
    store.update([entry('about:blank')], 0); store.flush();
    assert.deepEqual(SessionStore.open(directory).snapshot.tabs.map((tab) => tab.url), ['about:blank']);
  }
});

test('newer schemas and nonregular paths are never overwritten', () => {
  const directory = folder(); const file = path.join(directory, SESSION_FILE);
  const future = '{"schema":2,"future":"data"}'; fs.writeFileSync(file, future);
  const store = SessionStore.open(directory); assert.equal(store.persistent, false);
  store.update([entry('https://x.test/')], 0); store.flush();
  assert.equal(fs.readFileSync(file, 'utf8'), future);
  const directoryPath = folder(); fs.mkdirSync(path.join(directoryPath, SESSION_FILE));
  const nonregular = SessionStore.open(directoryPath); nonregular.update([entry('about:blank')], 0); nonregular.flush();
  assert.equal(nonregular.persistent, false);
  assert.equal(fs.statSync(path.join(directoryPath, SESSION_FILE)).isDirectory(), true);
});

test('storage caps keep active tab and relative order; invalid live URLs become blanks', () => {
  const directory = folder(); const store = SessionStore.open(directory);
  store.update(Array.from({ length: 120 }, (_, index) => entry(`https://s${index}.test/`)), 119); store.flush();
  assert.equal(store.snapshot.tabs.length, MAX_SESSION_TABS);
  assert.equal(store.snapshot.activeIndex, 99);
  assert.equal(store.snapshot.tabs[99]!.url, 'https://s119.test/');
  store.update([entry('https://user:pw@example.com/', 'secret'), entry('http://foo.onion/')], 1); store.flush();
  assert.deepEqual(store.snapshot.tabs, [entry('about:blank', 'New tab'), entry('about:blank', 'New tab')]);
});

test('failed writes retain the previous snapshot and explain recovery; flush retries', () => {
  const directory = folder(); const store = SessionStore.open(directory);
  const file = path.join(directory, SESSION_FILE);
  fs.mkdirSync(file); // deterministic write failure without changing permissions
  store.update([entry('https://x.test/')], 0); store.flush();
  assert.equal(store.persistent, false); assert.match(store.notice, /Tabs could not be saved/);
  assert.equal(fs.existsSync(`${file}.${process.pid}.tmp`), false);
  fs.rmdirSync(file); store.flush();
  assert.equal(store.persistent, true); assert.equal(store.notice, '');
  assert.equal(SessionStore.open(directory).snapshot.tabs[0]!.url, 'https://x.test/');
});
