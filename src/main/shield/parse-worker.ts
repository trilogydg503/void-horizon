/**
 * Worker thread: parses filter-list text into serialized engines, off the main thread
 * where every `webRequest` decision runs. It uses Ghostery's core engine (no Electron
 * import, no hooks, no IPC); the bytes are identical to the Electron engine's own
 * serialization and are deserialized on the main thread (`parse-off-thread.ts`).
 * It receives list text only and never fetches, writes files or runs list content.
 */
import { parentPort, workerData } from 'node:worker_threads';
import { FiltersEngine } from '@ghostery/adblocker';
import { ENGINE_OPTIONS, POPUP_ENGINE_OPTIONS, type ParsedEngine } from './engine-options';
import { popupFilterText } from './popup-filters';
import { proceduralFilterText } from './procedural';

const sets = workerData as readonly (readonly string[])[];
try {
  // BUG-141: each set also gets its pop-up engine, from the same text (popup-filters.ts).
  const engines: ParsedEngine[] = sets.map((texts) => {
    const text = texts.join('\n');
    // BUG-142: same procedural rewrite as HorizonShield.fromLists, so both engines agree.
    return { main: FiltersEngine.parse(proceduralFilterText(text), ENGINE_OPTIONS).serialize(),
      popups: FiltersEngine.parse(popupFilterText(text).text, POPUP_ENGINE_OPTIONS).serialize() };
  });
  parentPort?.postMessage({ ok: true, engines },
    engines.flatMap((engine) => [engine.main.buffer as ArrayBuffer, engine.popups.buffer as ArrayBuffer]));
} catch (error: unknown) {
  parentPort?.postMessage({ ok: false, error: error instanceof Error ? error.message : String(error) });
}
