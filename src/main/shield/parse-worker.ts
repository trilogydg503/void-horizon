/**
 * Worker thread: parses filter-list text into serialized engines, off the main thread
 * where every `webRequest` decision runs. It uses Ghostery's core engine (no Electron
 * import, no hooks, no IPC); the bytes are identical to the Electron engine's own
 * serialization and are deserialized on the main thread (`parse-off-thread.ts`).
 * It receives list text only and never fetches, writes files or runs list content.
 */
import { parentPort, workerData } from 'node:worker_threads';
import { FiltersEngine } from '@ghostery/adblocker';
import { ENGINE_OPTIONS } from './engine-options';

const sets = workerData as readonly (readonly string[])[];
try {
  const engines = sets.map((texts) => FiltersEngine.parse(texts.join('\n'), ENGINE_OPTIONS).serialize());
  parentPort?.postMessage({ ok: true, engines }, engines.map((bytes) => bytes.buffer as ArrayBuffer));
} catch (error: unknown) {
  parentPort?.postMessage({ ok: false, error: error instanceof Error ? error.message : String(error) });
}
