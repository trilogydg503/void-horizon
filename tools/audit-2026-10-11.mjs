/** Reproduce audit findings against compiled product code; never use an owner profile.
 * Outcomes are explicit: PASS for repaired behavior, REPRODUCED for outstanding defects.
 * Run after npm run build: node tools/audit-2026-10-11.mjs
 */
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import console from 'node:console';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { DownloadManager } = require('../out/src/main/downloads.js');
const { chosenDestination, placeDownload } = require('../out/src/main/download-path.js');
const { BookmarkStore } = require('../out/src/main/bookmarks.js');
const { HistoryStore } = require('../out/src/main/history.js');
const root = path.resolve(import.meta.dirname, '..');
const resultsFolder = path.join(root, 'test-results');
fs.mkdirSync(resultsFolder, { recursive: true });
const fixture = fs.mkdtempSync(path.join(resultsFolder, 'audit-2026-10-11-'));
const results = [];
const folder = (name) => { const value = path.join(fixture, name); fs.mkdirSync(value); return value; };
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const now = 200 * 86400000;
const url = (index) => `https://fixture.test/${index}/`.padEnd(2048, 'a');
const title = 'T'.repeat(300);

// Native Windows would ask about the raw fullwidth name. The product changes it
// to an already existing ASCII name and infers overwrite consent for that name.
{
  const directory = folder('save-as');
  const selected = path.join(directory, '\uff52\uff45\uff50\uff4f\uff52\uff54.txt');
  const victim = path.join(directory, 'report.txt');
  const source = path.join(directory, 'fixture.vhpart');
  fs.writeFileSync(victim, 'existing unrelated fixture');
  fs.writeFileSync(source, 'new fixture download');
  assert.equal(fs.existsSync(selected), false);
  assert.equal(chosenDestination(selected).name, 'report.txt');
  // Exercise the actual compiled decision method with only its two dependencies.
  const choice = DownloadManager.prototype.decide.call(
    { folder: directory, entries: new Map() }, { state: { name: 'download.txt' } }, selected);
  assert.equal(choice.phase, 'chosen');
  assert.equal(choice.replace, false);
  const placed = placeDownload(source, choice.folder, choice.name, choice.replace);
  assert.equal(fs.readFileSync(victim, 'utf8'), 'existing unrelated fixture');
  assert.equal(fs.readFileSync(placed.path, 'utf8'), 'new fixture download');
  results.push({ bug: 'BUG-048', outcome: 'PASS', selectedExists: false,
    sanitizedName: choice.name, replace: choice.replace, unrelatedFileOverwritten: false });
}

// Loading prunes memory, but closing an otherwise idle store does not prune disk.
{
  const directory = folder('retention');
  const file = path.join(directory, 'history.json');
  write(file, { schema: 1, entries: [
    { url: 'https://expired.test/', title: 'Expired fixture', visitedAt: now - 91 * 86400000 },
    { url: 'https://recent.test/', title: 'Recent fixture', visitedAt: now },
  ] });
  const history = HistoryStore.open(directory, () => now);
  assert.equal(history.size, 1);
  history.flush();
  assert.equal(json(file).entries.length, 2);
  results.push({ bug: 'BUG-049', outcome: 'REPRODUCED', visibleEntries: history.size,
    diskEntriesAfterFlush: json(file).entries.length, expiredEntryRetained: true });
}

// Seed a valid file immediately below each reader cap, then use normal product
// APIs to cross it. No malformed records, import bypass or count-limit violation.
function seed(directory, fileName, key, limit, timestampKey) {
  let count = Math.floor(limit / 2450);
  const entries = [];
  const extend = (length) => {
    while (entries.length < length) entries.push({ url: url(entries.length), title, [timestampKey]: now });
  };
  const data = () => ({ schema: 1, [key]: entries.slice(0, count) });
  extend(count + 1);
  while (Buffer.byteLength(JSON.stringify(data(), null, 2) + '\n') > limit) count--;
  for (;;) {
    count++; extend(count + 1);
    if (Buffer.byteLength(JSON.stringify(data(), null, 2) + '\n') > limit) { count--; break; }
  }
  assert.ok(count < 4998);
  const file = path.join(directory, fileName);
  write(file, data());
  assert.ok(fs.statSync(file).size <= limit);
  return { file, count };
}
{
  const directory = folder('bookmark-size');
  const { file, count } = seed(directory, 'bookmarks.json', 'bookmarks', 4 * 1024 * 1024, 'addedAt');
  const store = BookmarkStore.open(directory);
  assert.equal(store.size, count);
  store.toggle(url(count), title, now);
  store.toggle(url(count + 1), title, now);
  assert.equal(store.persistent, true);
  const bytes = fs.statSync(file).size;
  assert.ok(bytes > 4 * 1024 * 1024);
  const recovered = BookmarkStore.open(directory);
  assert.equal(recovered.size, count + 2);
  results.push({ bug: 'BUG-050', area: 'bookmarks', outcome: 'PASS',
    savedEntries: count + 2, writtenBytes: bytes, formerReaderLimit: 4 * 1024 * 1024,
    reportedSaved: store.persistent, restoredEntries: recovered.size, notice: recovered.notice });
}
{
  const directory = folder('history-size');
  const { file, count } = seed(directory, 'history.json', 'entries', 8 * 1024 * 1024, 'visitedAt');
  const store = HistoryStore.open(directory, () => now);
  assert.equal(store.size, count);
  store.record(9999, url(count), title); store.flush();
  assert.equal(store.persistent, true);
  const bytes = fs.statSync(file).size;
  assert.ok(bytes > 8 * 1024 * 1024);
  const recovered = HistoryStore.open(directory, () => now);
  assert.equal(recovered.size, count + 1);
  results.push({ bug: 'BUG-050', area: 'history', outcome: 'PASS',
    savedEntries: count + 1, writtenBytes: bytes, formerReaderLimit: 8 * 1024 * 1024,
    reportedSaved: store.persistent, restoredEntries: recovered.size, notice: recovered.notice });
}
const report = { baselineHead: '4601e9c', checked: 'current compiled source', fixture, results };
write(path.join(resultsFolder, 'audit-2026-10-11-findings.json'), report);
console.log(JSON.stringify(report, null, 2));
