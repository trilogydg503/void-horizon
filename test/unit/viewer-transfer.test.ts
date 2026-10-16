/** Actual claim/update/done lifecycle with a fake DownloadItem and disposable files. */
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import type { DownloadItem } from 'electron';
import { DocumentViewer } from '../../src/main/document-viewer';
import { VIEWER_MAX_BYTES } from '../../src/main/viewer-format';

class Transfer extends EventEmitter {
  received = 0;
  total = -1;
  saved = '';
  cancelled = 0;
  getReceivedBytes(): number { return this.received; }
  getTotalBytes(): number { return this.total; }
  setSavePath(file: string): void { this.saved = file; }
  getState(): string { return this.cancelled ? 'cancelled' : 'progressing'; }
  cancel(): void { this.cancelled++; this.emit('done', {}, 'cancelled'); }
}

function fixture(t: TestContext): { viewer: DocumentViewer; item: Transfer } {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-viewer-bound-'));
  // No Electron Session is needed to exercise claim's real filesystem/event lifecycle.
  const viewer = Object.create(DocumentViewer.prototype) as DocumentViewer;
  Object.assign(viewer, { directory, documents: new Map(), settlers: new Map() });
  t.after(() => { fs.rmSync(directory, { recursive: true, force: true }); });
  return { viewer, item: new Transfer() };
}

test('BUG-077: an unknown-length preview is cancelled past the byte limit, settles and removes partial bytes/listeners', async (t) => {
  const { viewer, item } = fixture(t);
  let changed = 0;
  const document = viewer.claim(item as unknown as DownloadItem, {
    choice: { kind: 'pdf', format: 'PDF' }, name: 'chunked.pdf', source: 'https://fixture.example/doc', sourceUrl: 'https://fixture.example/doc',
  }, () => { changed++; });
  assert.ok(document);
  fs.writeFileSync(item.saved, '%PDF-partial');
  item.received = VIEWER_MAX_BYTES;
  item.emit('updated');
  assert.equal(item.cancelled, 0, 'exact limit remains usable');
  item.received++;
  item.emit('updated');
  assert.equal(item.cancelled, 0, 'never cancel inside Chromium progress observer dispatch');
  await document.settled;
  assert.equal(item.cancelled, 1);
  assert.equal(document.status, 'failed');
  assert.match(document.failure!, /100 MiB preview limit/);
  assert.equal(document.item, undefined);
  assert.equal(fs.existsSync(item.saved), false);
  assert.equal(item.listenerCount('updated') + item.listenerCount('done'), 0);
  assert.ok(changed > 0);
  viewer.remove(document.token);
  assert.equal(viewer.size, 0);
});

test('BUG-077: a changed declared size and a final oversize completion both fail closed', async (t) => {
  for (const mode of ['declared', 'completion']) {
    const { viewer, item } = fixture(t);
    const document = viewer.claim(item as unknown as DownloadItem, {
      choice: { kind: 'text', format: 'Text' }, name: 'chunked.txt', source: '', sourceUrl: '',
    }, () => undefined)!;
    if (mode === 'declared') { item.total = VIEWER_MAX_BYTES + 1; item.emit('updated'); }
    else { item.received = VIEWER_MAX_BYTES + 1; item.emit('done', {}, 'completed'); }
    await document.settled;
    assert.equal(document.status, 'failed', mode);
    assert.equal(fs.existsSync(item.saved), false, mode);
    assert.equal(item.listenerCount('updated') + item.listenerCount('done'), 0, mode);
  }
});

test('bounded unknown-length transfers still complete and retain their original bytes', async (t) => {
  const { viewer, item } = fixture(t);
  const document = viewer.claim(item as unknown as DownloadItem, {
    choice: { kind: 'pdf', format: 'PDF' }, name: 'normal.pdf', source: '', sourceUrl: '',
  }, () => undefined)!;
  const bytes = Buffer.from('%PDF-fixture');
  fs.writeFileSync(item.saved, bytes);
  item.received = bytes.length;
  item.emit('done', {}, 'completed');
  await document.settled;
  assert.equal(document.status, 'ready');
  assert.equal(item.cancelled, 0);
  assert.deepEqual(fs.readFileSync(item.saved), bytes);
  assert.equal(item.listenerCount('updated') + item.listenerCount('done'), 0);
});
