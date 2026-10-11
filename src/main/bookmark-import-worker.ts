import { parentPort, workerData } from 'node:worker_threads';
import { readBookmarkExport } from './bookmark-html';

try {
  parentPort?.postMessage({ ok: true, parsed: readBookmarkExport(workerData as string) });
} catch (error: unknown) {
  // Never export full filesystem paths or the contents of rejected files.
  const code = (error as NodeJS.ErrnoException).code;
  parentPort?.postMessage({ ok: false, detail: code ? `Bookmark file could not be read (${code}).` : error instanceof Error ? error.message : 'Bookmark file could not be parsed.' });
}
