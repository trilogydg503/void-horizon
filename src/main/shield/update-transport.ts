import { net, type Session } from 'electron';
import type { Hop, Transport } from './filter-updates';

/** Async-iterable chunk queue that ends or fails exactly once. */
class ChunkQueue implements AsyncIterable<Uint8Array> {
  private readonly chunks: Uint8Array[] = [];
  private waiting: (() => void) | undefined;
  private done = false;
  private failure: Error | undefined;

  push(chunk: Uint8Array): void { if (!this.done) { this.chunks.push(chunk); this.wake(); } }
  end(): void { this.done = true; this.wake(); }
  fail(error: Error): void { if (!this.done) { this.failure = error; this.done = true; this.wake(); } }

  private wake(): void { const waiting = this.waiting; this.waiting = undefined; waiting?.(); }

  async *[Symbol.asyncIterator](): AsyncIterator<Uint8Array> {
    for (;;) {
      const chunk = this.chunks.shift();
      if (chunk !== undefined) { yield chunk; continue; }
      if (this.failure) throw this.failure;
      if (this.done) return;
      await new Promise<void>((resolve) => { this.waiting = resolve; });
    }
  }
}

/**
 * Production transport for list updates: Chromium's network stack (Windows certificate
 * store and proxy settings) in a dedicated in-memory session, without cookies, referrer
 * or cache. One hop only: a redirect is reported to the update policy, never followed here.
 */
export function electronTransport(session: Session): Transport {
  return (url, signal) => new Promise<Hop>((resolve, reject) => {
    const queue = new ChunkQueue();
    const request = net.request({ url, session, redirect: 'manual', credentials: 'omit', useSessionCookies: false, cache: 'no-store', referrerPolicy: 'no-referrer' });
    const stop = (): void => { signal.removeEventListener('abort', onAbort); request.abort(); };
    const onAbort = (): void => { const error = new Error('timed out'); stop(); queue.fail(error); reject(error); };
    if (signal.aborted) { onAbort(); return; }
    signal.addEventListener('abort', onAbort, { once: true });
    const cancel = (): void => { stop(); queue.end(); };
    request.on('redirect', (status, _method, location) => {
      resolve({ status, location, chunks: queue, cancel });
      cancel();
    });
    request.on('response', (response) => {
      response.on('data', (chunk: Buffer) => queue.push(chunk));
      response.on('end', () => { signal.removeEventListener('abort', onAbort); queue.end(); });
      response.on('error', (error: Error) => queue.fail(error));
      response.on('aborted', () => queue.fail(new Error('response aborted')));
      resolve({ status: response.statusCode, location: undefined, chunks: queue, cancel });
    });
    request.on('error', (error) => { signal.removeEventListener('abort', onAbort); queue.fail(error); reject(error); });
    request.end();
  });
}
