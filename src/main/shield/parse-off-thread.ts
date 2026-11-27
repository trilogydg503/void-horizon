import path from 'node:path';
import { Worker } from 'node:worker_threads';
import type { ParsedEngine } from './engine-options';

/**
 * Parse each set of list texts in a worker thread and return serialized engines, so
 * an update never stalls request decisions on the main thread. Bounded by a timeout;
 * the worker is always terminated.
 */
export function parseOffThread(sets: readonly (readonly string[])[], timeoutMs = 120_000): Promise<ParsedEngine[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'parse-worker.js'), { workerData: sets });
    const timer = setTimeout(() => finish(new Error('Filter parsing timed out')), timeoutMs);
    let settled = false;
    function finish(error: Error | undefined, engines?: ParsedEngine[]): void {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      if (error) reject(error); else resolve(engines ?? []);
    }
    worker.once('message', (message: { ok: boolean; engines?: ParsedEngine[]; error?: string }) => {
      if (message.ok && Array.isArray(message.engines) && message.engines.length === sets.length
        && message.engines.every((engine) => engine?.main instanceof Uint8Array && engine.popups instanceof Uint8Array)) finish(undefined, message.engines);
      else finish(new Error(`Filter parsing failed: ${message.error ?? 'unexpected worker result'}`));
    });
    worker.once('error', (error: unknown) => finish(error instanceof Error ? error : new Error(String(error))));
    worker.once('exit', (code) => finish(new Error(`Filter parser exited early (${code})`)));
  });
}
