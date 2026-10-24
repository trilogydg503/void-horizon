import { performance } from 'node:perf_hooks';

/** Bound utility-process messages while reporting actual I/O activity, including hash work. */
export function transferProgress(send: (done: number, total: number) => void): (done: number, total: number) => void {
  let last = -Infinity;
  let completed = false;
  return (done, total) => {
    const now = performance.now();
    if (done === total && completed) return;
    if (done === total || now - last >= 250) { last = now; completed = done === total; send(done, total); }
  };
}
