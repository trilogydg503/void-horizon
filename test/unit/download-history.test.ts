import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { DownloadHistoryStore, DOWNLOAD_HISTORY_FILE, MAX_DOWNLOAD_HISTORY } from '../../src/main/download-history';
import type { DownloadState } from '../../src/shared/browser';
import { parseCommand } from '../../src/shared/browser';

function state(now: number, status: DownloadState['status'] = 'completed'): DownloadState {
  return { id: 1, name: 'test.txt', source: 'https://user:secret@example.com/file?token=secret#part', initiator: 'https://example.com/?key=secret', received: 128, total: 512,
    path: 'C:\\Downloads\\test.txt', status, startedAt: now, detail: 'not persisted', choosing: false, retryable: true, retryPending: false, active: true };
}
test('download history stores bounded redacted metadata, never URLs/capabilities; paused restarts as interrupted', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-download-history-'));
  const now = Date.now();
  try {
    const store = DownloadHistoryStore.open(dir, () => now);
    store.schedule(() => Array.from({ length: 105 }, (_, i) => ({ ...state(now, i === 104 ? 'paused' : 'completed'), id: i })));
    store.flush();
    assert.equal(store.persistent, true);
    const text = fs.readFileSync(path.join(dir, DOWNLOAD_HISTORY_FILE), 'utf8');
    assert.doesNotMatch(text, /secret|token|part|retry|active|detail/);
    const reopened = DownloadHistoryStore.open(dir, () => now);
    assert.equal(reopened.list().length, MAX_DOWNLOAD_HISTORY);
    assert.equal(reopened.list().at(-1)!.status, 'interrupted');
    assert.equal(reopened.list().at(-1)!.path, '');
    store.schedule(() => []); store.flush(); assert.deepEqual(DownloadHistoryStore.open(dir).list(), []);
    assert.equal(fs.readdirSync(dir).length, 1, 'no backup copy of cleared metadata');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('invalid/expired paths and records are refused; corrupt/future files and failed writes are honest', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-download-recovery-'));
  const now = Date.now(); const file = path.join(dir, DOWNLOAD_HISTORY_FILE);
  try {
    fs.writeFileSync(file, JSON.stringify({ schema: 1, entries: [{ ...state(now), path: '\\\\?\\C:\\file.exe' }, { ...state(now), startedAt: 0 }, { ...state(now), received: -1 }] }));
    let store = DownloadHistoryStore.open(dir, () => now);
    assert.equal(store.list().length, 1); assert.equal(store.list()[0]!.path, '');
    fs.writeFileSync(file, 'broken'); store = DownloadHistoryStore.open(dir);
    assert.match(store.notice, /could not be read/);
    store.schedule(() => [state(now)]); store.flush();
    assert.equal(fs.readdirSync(dir).length, 2, 'unreadable copy retained before explicit Clear');
    store.clearDamagedCopies(); store.schedule(() => []); store.flush();
    assert.equal(fs.readdirSync(dir).length, 1);
    const future = '{"schema":2,"entries":[]}'; fs.writeFileSync(file, future);
    store = DownloadHistoryStore.open(dir); store.schedule(() => [state(now)]); store.flush();
    assert.equal(store.persistent, false); assert.equal(fs.readFileSync(file, 'utf8'), future);
    fs.rmSync(file); fs.mkdirSync(file);
    store = DownloadHistoryStore.open(dir); store.schedule(() => []); store.flush();
    assert.equal(store.persistent, false); assert.match(store.notice, /could not be read/);
    for (const command of [{ action: 'download-pause', id: 1 }, { action: 'download-resume', id: 2 }, { action: 'download-clear-finished' }]) assert.ok(parseCommand(command));
    assert.throws(() => parseCommand({ action: 'download-resume', id: 1, path: 'C:/secret' }));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('BUG-125: progress ticks and pause never rewrite the file; real record changes still do', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-download-churn-'));
  const now = Date.now(); const file = path.join(dir, DOWNLOAD_HISTORY_FILE);
  const rows = (received: number, status: DownloadState['status']): DownloadState[] => [state(now), { ...state(now, status), id: 2, name: 'live.bin', received, path: '' }];
  try {
    const store = DownloadHistoryStore.open(dir, () => now);
    store.schedule(() => rows(10, 'progressing')); store.flush();
    assert.equal((JSON.parse(fs.readFileSync(file, 'utf8')) as { entries: DownloadState[] }).entries[1]!.received, 0, 'a running transfer saves no live byte count');
    fs.writeFileSync(file, 'untouched');
    for (const [received, status] of [[5000, 'progressing'], [9000, 'paused'], [12000, 'progressing']] as const) { store.schedule(() => rows(received, status)); store.flush(); }
    assert.equal(fs.readFileSync(file, 'utf8'), 'untouched', 'progress, pause and resume alone write nothing');
    store.schedule(() => rows(512, 'completed')); store.flush();
    const saved = (JSON.parse(fs.readFileSync(file, 'utf8')) as { entries: DownloadState[] }).entries[1]!;
    assert.equal(saved.status, 'completed'); assert.equal(saved.received, 512);
    assert.equal(DownloadHistoryStore.open(dir, () => now).list()[1]!.status, 'completed');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('BUG-127: network-share paths survive a restart; device namespaces, dot segments and folders never do', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-download-share-'));
  const now = Date.now(); const file = path.join(dir, DOWNLOAD_HISTORY_FILE);
  const kept = ['\\\\server\\share\\dir\\report.pdf', '\\\\DESKTOP-01\\Shared Files\\a b.txt', '\\\\server\\c$\\a.txt', 'C:\\Downloads\\a.txt'];
  const refused = ['\\\\?\\C:\\a.txt', '\\\\.\\pipe\\a.txt', '\\\\..\\share\\a.txt', '\\\\server\\..\\a.txt', '\\\\server\\.\\a.txt',
    '\\\\server\\share\\..\\a.txt', '\\\\server\\share\\', '\\\\server\\share', '//server/share/a.txt', '\\\\server\\share/a.txt', '\\\\server\\share\\a.txt:stream', 'C:\\Downloads\\'];
  try {
    fs.writeFileSync(file, JSON.stringify({ schema: 1, entries: [...kept, ...refused].map((saved, id) => ({ ...state(now), id, path: saved })) }));
    const store = DownloadHistoryStore.open(dir, () => now);
    assert.deepEqual(store.list().map(row => row.path), [...kept, ...refused.map(() => '')]);
    store.schedule(() => store.list().map((row, id) => ({ ...state(now), ...row, id }))); store.flush();
    assert.deepEqual(DownloadHistoryStore.open(dir, () => now).list().map(row => row.path).slice(0, kept.length), kept);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
