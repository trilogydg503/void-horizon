import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { AppUpdater, type WorkerProcess } from '../../src/main/update/app-updater';
import { checkShare, downloadRelease } from '../../src/main/update/share-ops';
import { transferProgress } from '../../src/main/update/transfer-progress';
import type { WorkerReply, WorkerRequest } from '../../src/main/update/share-worker';
import { fakePackage, makeReleaseKey, publishTo } from '../update/fixtures';

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
for (const mode of ['share', 'reuse', 'existing', 'stalled'] as const) {
  test(`BUG-099: ${mode} I/O uses real activity for the idle deadline`, async (context) => {
    const temp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'vh-transfer-')));
    const streams = new Set<Readable>(); const jobs: Promise<void>[] = [];
    let updater: AppUpdater | undefined; let bytesArrived = 0;
    try {
      const key = makeReleaseKey(temp); const share = path.join(temp, 'share'); fs.mkdirSync(share);
      const root = path.join(temp, 'install'); fs.mkdirSync(root);
      const text = 'abcdefghijkl';
      const first = await fakePackage(path.join(temp, 'p0'), '0.1.0', key.pem, mode === 'reuse' ? { 'resources/slow.bin': text } : {});
      const second = await fakePackage(path.join(temp, 'p1'), '0.1.1', key.pem, { 'resources/slow.bin': text });
      assert.equal(publishTo(share, second, key).status, 0);
      const active = path.join(root, 'app-0.1.0'); fs.cpSync(first, active, { recursive: true });
      const target = path.join(root, 'app-0.1.1');
      if (mode === 'existing') fs.cpSync(second, target, { recursive: true });
      const slow = path.join(mode === 'reuse' ? active : mode === 'existing' ? target : path.join(share, 'releases', '0.1.1'), 'resources/slow.bin');
      const original = fs.createReadStream;
      context.mock.method(fs, 'createReadStream', (...args: Parameters<typeof fs.createReadStream>) => {
        if (args[0] !== slow) return original(...args);
        const bytes = fs.readFileSync(slow);
        let sent = false;
        const stream = mode === 'stalled' ? new Readable({ read() {
          if (!sent) { sent = true; bytesArrived++; this.push(bytes.subarray(0, 1)); }
          // One real byte arrives, then the transfer remains open without more data.
        } }) : Readable.from((async function* () {
          for (const byte of bytes) { await delay(100); bytesArrived++; yield Buffer.from([byte]); }
        })());
        streams.add(stream); stream.once('close', () => streams.delete(stream)); return stream;
      });
      class FileWorker extends EventEmitter<{ message: [WorkerReply]; exit: [number] }> implements WorkerProcess {
        private killed = false;
        kill(): boolean { this.killed = true; for (const stream of streams) stream.destroy(new Error('Worker killed')); return true; }
        postMessage(message: WorkerRequest): void {
          const job = (async () => {
            try {
              let reply: WorkerReply;
              if (message.op === 'check') reply = { type: 'checked', result: await checkShare(message.request) };
              else reply = { type: 'downloaded', ...await downloadRelease(message.request,
                transferProgress((done, total) => { if (!this.killed) this.emit('message', { type: 'progress', done, total }); })) };
              if (!this.killed) this.emit('message', reply);
            } catch (error: unknown) { if (!this.killed) this.emit('message', { type: 'error', message: String(error) }); }
          })(); jobs.push(job);
        }
      }
      updater = new AppUpdater({ lookup: { installed: true, installation: { root, active, version: '0.1.0', share, checks: false, previous: '' } },
        version: '0.1.0', electron: '44.9.3', publicKeyPem: key.pem, workerPath: '',
        onChange: () => undefined, confirm: () => Promise.resolve(false), audible: () => true,
        privateWindows: () => 0, quit: () => assert.fail('never restarts'), fork: () => new FileWorker(), downloadIdleMs: 800 });
      const started = Date.now(); await updater.check(); await Promise.all(jobs);
      if (mode === 'stalled') {
        assert.equal(updater.state.status, 'failed'); assert.match(updater.state.detail, /did not answer in time/);
        assert.equal(fs.existsSync(target), false); assert.deepEqual(fs.readdirSync(root), ['app-0.1.0']);
      } else {
        assert.equal(updater.state.status, 'ready', updater.state.detail);
        assert.ok(Date.now() - started > 800, 'active transfer exceeds the idle deadline');
        assert.ok(bytesArrived >= text.length); assert.equal(fs.readFileSync(path.join(target, 'resources/slow.bin'), 'utf8'), text);
      }
      assert.equal(fs.existsSync(path.join(active, 'VOID HORIZON.exe')), true);
    } finally {
      updater?.dispose(); for (const stream of streams) stream.destroy();
      await Promise.allSettled(jobs); fs.rmSync(temp, { recursive: true, force: true });
    }
  });
}
