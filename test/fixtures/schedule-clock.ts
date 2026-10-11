import type { ScheduleClock } from '../../src/main/shield/filter-schedule';
/** Test-only clock; production never exposes timing overrides to renderer IPC. */
export class TestScheduleClock implements ScheduleClock {
  time = Date.UTC(2026, 9, 11, 12);
  private id = 0;
  private readonly jobs = new Map<number, { at: number; run: () => void }>();
  now(): number { return this.time; }
  get timers(): number { return this.jobs.size; }
  after(delay: number, run: () => void): () => void {
    const id = ++this.id; this.jobs.set(id, { at: this.time + delay, run });
    return () => { this.jobs.delete(id); };
  }
  advance(ms: number): void {
    const target = this.time + ms;
    for (let count = 0; count < 100; count++) {
      const next = [...this.jobs].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > target) { this.time = target; return; }
      this.time = next[1].at; this.jobs.delete(next[0]); next[1].run();
    }
    throw new Error('Unexpected timer loop');
  }
}
