import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import type { WebContents } from 'electron';
import { ensurePdfExport, isPdfExportUrl, PDF_EXPORT_SOURCE, pdfExportSource } from '../../src/main/pdf-export';
import { PDF_VIEWER_HOST } from '../../src/main/navigation-policy';

const capability = `blob:chrome-extension://${PDF_VIEWER_HOST}/12345678-abcd-1234-abcd-123456789abc`;
const bytes = Buffer.from('%PDF-1.4\noriginal fixture bytes\n');
const buffer = (value: Uint8Array): ArrayBuffer => Uint8Array.from(value).buffer;
interface Reply { dataToSave: ArrayBuffer; totalFileSize: number }

function component(read?: (offset: number, size: number) => Promise<Reply>): {
  save: () => Promise<boolean>; native: (request: string) => unknown; events: Map<string, () => void>;
  downloads: Array<{ name: string; blob: Blob }>; calls: Array<{ offset: number; size: number }>;
  revoked: string[]; timers: Map<number, { callback: () => void; milliseconds: number }>;
  released: () => number; original: string[]; notice: { textContent: string };
} {
  const calls: Array<{ offset: number; size: number }> = [];
  const downloads: Array<{ name: string; blob: Blob }> = [];
  const blobs = new Map<string, Blob>(); const revoked: string[] = [];
  const timers = new Map<number, { callback: () => void; milliseconds: number }>();
  const events = new Map<string, () => void>(); const original: string[] = [];
  let sequence = 0, releases = 0;
  const controller = {
    getSaveDataBlock: (request: string, offset: number, size: number): Promise<Reply> => {
      assert.equal(request, 'ORIGINAL'); calls.push({ offset, size });
      return read ? read(offset, size) : Promise.resolve({ dataToSave: buffer(bytes), totalFileSize: bytes.length });
    }, releaseSaveInBlockBuffers: () => { releases++; },
  };
  const viewer = { currentController: controller, save_: (request: string) => { original.push(request); },
    loadProgress_: 100, isConnected: true, fileName_: 'statement.pdf' };
  const notice = { textContent: '', style: { cssText: '', display: '' }, setAttribute: () => undefined };
  const window: { __horizonPdfSaveOriginal?: () => Promise<boolean>; addEventListener: (name: string, callback: () => void) => void } = {
    addEventListener: (name, callback) => { events.set(name, callback); },
  };
  const document = {
    body: { append: () => undefined }, querySelector: () => viewer,
    createElement: (tag: string) => {
      if (tag === 'div') return notice;
      const link = { href: '', download: '', click: () => { downloads.push({ name: link.download, blob: blobs.get(link.href)! }); }, remove: () => undefined };
      return link;
    },
  };
  const context = { window, document, ArrayBuffer, Uint8Array, Blob, Date,
    URL: {
      createObjectURL: (blob: Blob) => { const url = `capability-${blobs.size}`; blobs.set(url, blob); return url; },
      revokeObjectURL: (url: string) => { revoked.push(url); },
    },
    setTimeout: (callback: () => void, milliseconds: number) => { const id = ++sequence; timers.set(id, { callback, milliseconds }); return id; },
    clearTimeout: (id: number) => { timers.delete(id); },
  };
  assert.equal(vm.runInNewContext(PDF_EXPORT_SOURCE, context), true);
  assert.equal(vm.runInNewContext(PDF_EXPORT_SOURCE, context), true, 'installation is idempotent');
  return { save: () => window.__horizonPdfSaveOriginal!(), native: (request) => viewer.save_(request),
    events, downloads, calls, revoked, timers, released: () => releases, original, notice };
}

test('PDF export admits only the exact component blob capability URL', () => {
  assert.equal(isPdfExportUrl(capability), true);
  for (const target of [capability + '?token=x', capability + '#x', capability.replace(PDF_VIEWER_HOST, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'),
    capability.replace('blob:', ''), capability.replace('chrome-extension:', 'https:'),
    capability.replace(PDF_VIEWER_HOST, `${PDF_VIEWER_HOST}.attacker.test`), 'blob:null/id', 'data:application/pdf,x',
    'file:///C:/private.pdf', 'horizon-viewer://document/x', capability.replace('12345678-abcd-1234-abcd-123456789abc', 'file.pdf')])
    assert.equal(isPdfExportUrl(target), false, target);
});

test('original-byte export validates blocks, saves a PDF Blob and leaves edited save behavior intact', async () => {
  const fixture = component((offset, size) => {
    assert.equal(size, offset === 0 ? 0 : bytes.length - offset);
    return Promise.resolve({ dataToSave: buffer(offset === 0 ? bytes.subarray(0, 8) : bytes.subarray(offset)), totalFileSize: bytes.length });
  });
  assert.equal(await fixture.save(), true);
  assert.deepEqual(fixture.calls, [{ offset: 0, size: 0 }, { offset: 8, size: bytes.length - 8 }]);
  assert.equal(fixture.downloads.length, 1); assert.equal(fixture.downloads[0]!.name, 'statement.pdf');
  assert.equal(fixture.downloads[0]!.blob.type, 'application/pdf');
  assert.deepEqual(Buffer.from(await fixture.downloads[0]!.blob.arrayBuffer()), bytes);
  fixture.native('EDITED'); assert.deepEqual(fixture.original, ['EDITED']);
  assert.equal(fixture.released(), 1);
});

test('export refuses oversize, zero, fractional, wrong-signature and over-returned data without a download', async () => {
  const cases: Reply[] = [
    { totalFileSize: 100 * 1024 * 1024 + 1, dataToSave: buffer(bytes) },
    { totalFileSize: 0, dataToSave: buffer(bytes) }, { totalFileSize: 2.5, dataToSave: buffer(bytes) },
    { totalFileSize: bytes.length, dataToSave: buffer(Buffer.from('not a PDF document')) },
    { totalFileSize: bytes.length - 1, dataToSave: buffer(bytes) },
    { totalFileSize: bytes.length, dataToSave: new ArrayBuffer(0) },
  ];
  for (const reply of cases) {
    const fixture = component(() => Promise.resolve(reply));
    await assert.rejects(fixture.save());
    assert.equal(fixture.downloads.length, 0); assert.equal(fixture.released(), 1);
    assert.equal(fixture.timers.size, 0);
  }
});

test('a changed total or truncated subsequent block never produces a partial download', async () => {
  for (const changed of [true, false]) {
    const fixture = component((offset) => Promise.resolve({
      totalFileSize: offset > 0 && changed ? bytes.length + 1 : bytes.length,
      dataToSave: buffer(offset === 0 ? bytes.subarray(0, 8) : new Uint8Array(0)),
    }));
    await assert.rejects(fixture.save()); assert.equal(fixture.downloads.length, 0);
    assert.equal(fixture.released(), 1);
  }
});

test('a pending export excludes duplicate work and a departed component discards a late reply', async () => {
  let release!: (reply: Reply) => void;
  const fixture = component(() => new Promise((resolve) => { release = resolve; }));
  const pending = fixture.save(); await assert.rejects(fixture.save(), /already being prepared/);
  assert.equal(fixture.calls.length, 1);
  fixture.events.get('pagehide')!(); release({ totalFileSize: bytes.length, dataToSave: buffer(bytes) });
  await assert.rejects(pending, /closed or changed/);
  assert.equal(fixture.downloads.length, 0); assert.equal(fixture.released(), 1);
  await assert.rejects(fixture.save(), /Reopen/);
});

test('one unanswered component request times out and cannot accumulate retries in that document', async () => {
  const fixture = component(() => new Promise(() => undefined));
  const pending = fixture.save();
  const timer = [...fixture.timers.values()][0]!; assert.ok(timer.milliseconds <= 5000); timer.callback();
  await assert.rejects(pending, /timed out/); await assert.rejects(fixture.save(), /Reopen/);
  assert.equal(fixture.calls.length, 1); assert.equal(fixture.downloads.length, 0); assert.equal(fixture.released(), 1);
});

test('repeat saves revoke the previous capability and page departure clears the last one', async () => {
  const fixture = component();
  await fixture.save(); await fixture.save();
  assert.equal(fixture.downloads.length, 2); assert.equal(fixture.revoked.length, 1);
  assert.equal(fixture.timers.size, 1); assert.equal([...fixture.timers.values()][0]!.milliseconds, 30000);
  fixture.events.get('pagehide')!(); assert.equal(fixture.revoked.length, 2); assert.equal(fixture.timers.size, 0);
});

test('only an installed live owned component can attach a redacted original source', async () => {
  const frame = { url: `chrome-extension://${PDF_VIEWER_HOST}/index.html`, detached: false,
    executeJavaScript: (source: string) => Promise.resolve(source === PDF_EXPORT_SOURCE ? true : 'https://fixture.example/statement.pdf?secret=fixture#x') };
  const contents = { isDestroyed: () => false, mainFrame: { framesInSubtree: [frame] } } as unknown as WebContents;
  assert.equal(pdfExportSource(contents, capability), undefined);
  await ensurePdfExport(contents); assert.equal(pdfExportSource(contents, capability), 'https://fixture.example/statement.pdf');
  assert.equal(pdfExportSource(contents, 'blob:https://fixture.example/1234'), undefined);
  frame.detached = true; assert.equal(pdfExportSource(contents, capability), undefined);
  await assert.rejects(ensurePdfExport(contents), /still loading/);
});

test('an unready component can initialize on its next load event', async () => {
  let ready = false;
  const frame = { url: `chrome-extension://${PDF_VIEWER_HOST}/index.html`, detached: false,
    executeJavaScript: (source: string) => Promise.resolve(source === PDF_EXPORT_SOURCE ? ready : 'https://fixture.example/ready.pdf') };
  const contents = { isDestroyed: () => false, mainFrame: { framesInSubtree: [frame] } } as unknown as WebContents;
  await assert.rejects(ensurePdfExport(contents), /unavailable/);
  assert.equal(pdfExportSource(contents, capability), undefined);
  ready = true; await ensurePdfExport(contents);
  assert.equal(pdfExportSource(contents, capability), 'https://fixture.example/ready.pdf');
});

test('stalled initialization has a main-process deadline and a late reply cannot admit exports', async () => {
  let release!: (value: string) => void; let reads = 0;
  const frame = { url: `chrome-extension://${PDF_VIEWER_HOST}/index.html`, detached: false,
    executeJavaScript: (source: string): Promise<unknown> => {
      if (source === PDF_EXPORT_SOURCE) return Promise.resolve(true);
      reads++; return new Promise<string>((resolve) => { release = resolve; });
    } };
  const contents = { isDestroyed: () => false, mainFrame: { framesInSubtree: [frame] } } as unknown as WebContents;
  await assert.rejects(ensurePdfExport(contents), /initialization timed out/);
  release('https://fixture.example/late.pdf'); await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(pdfExportSource(contents, capability), undefined);
  await assert.rejects(ensurePdfExport(contents), /initialization timed out/);
  assert.equal(reads, 1, 'no repeated requests queued to a stalled document');
});
