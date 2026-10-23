/**
 * Electron utility process for the home update share (docs/UPDATES.md). The main process
 * starts one per operation and kills it on timeout, so share I/O never blocks browsing.
 * Messages are validated on both sides; no browsing data is ever sent here.
 */
import { UpdateRefusal } from './manifest';
import { checkShare, downloadRelease, type DownloadRequest } from './share-ops';

// After this module's own requires (which may load from app.asar): from here on, fs sees
// resources\app.asar on the share and in the install as the plain file it is, not a folder.
process.noAsar = true;

export type WorkerRequest = { readonly op: 'check' | 'download'; readonly request: DownloadRequest };
export type WorkerReply =
  | { readonly type: 'checked'; readonly result: Awaited<ReturnType<typeof checkShare>> }
  | { readonly type: 'progress'; readonly done: number; readonly total: number }
  | { readonly type: 'downloaded'; readonly version: string; readonly reused: number; readonly copied: number }
  | { readonly type: 'error'; readonly message: string };

const port = (process as NodeJS.Process & { parentPort: Electron.ParentPort }).parentPort;
const send = (reply: WorkerReply): void => port.postMessage(reply);

port.once('message', (event: Electron.MessageEvent) => {
  const message = event.data as WorkerRequest;
  void (async () => {
    try {
      if (message.op === 'check') send({ type: 'checked', result: await checkShare(message.request) });
      else {
        let last = 0;
        const result = await downloadRelease(message.request, (done, total) => {
          const now = Date.now();
          if (done === total || now - last >= 250) { last = now; send({ type: 'progress', done, total }); }
        });
        send({ type: 'downloaded', ...result });
      }
    } catch (error: unknown) {
      send({ type: 'error', message: error instanceof UpdateRefusal ? error.message : `The update share could not be used: ${error instanceof Error ? error.message : String(error)}` });
    }
  })();
});
