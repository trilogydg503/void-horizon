/** One opt-in application timer. Manual/scheduled checks share the existing updater. */
import type { ListScheduleState, ListUpdateState } from '../../shared/browser';
import type { FilterUpdater } from './filter-updates';
import type { ScheduleStore } from './schedule-store';

export const DAILY_CHECK_MS = 24 * 60 * 60 * 1000;
export const STARTUP_GRACE_MS = 60 * 1000;
export const RETRY_CHECK_MS = 60 * 60 * 1000;
export interface ScheduleClock {
  now(): number;
  after(delay: number, callback: () => void): () => void;
}
const CLOCK: ScheduleClock = {
  now: () => Date.now(),
  after: (ms, callback) => { const timer = setTimeout(callback, ms); timer.unref(); return () => clearTimeout(timer); },
};
type UpdateSource = Pick<FilterUpdater, 'state' | 'check' | 'addObserver'>;

export class FilterSchedule {
  private enabled: boolean;
  private stopped = false;
  private suspended = false;
  private cancelTimer: (() => void) | undefined;
  private readonly detach: () => void;
  private floor = 0;
  constructor(private readonly updater: UpdateSource, private readonly store: ScheduleStore,
    enabled: boolean, private readonly changed: () => void, private readonly clock: ScheduleClock = CLOCK) {
    this.enabled = enabled; this.floor = clock.now() + STARTUP_GRACE_MS;
    this.detach = updater.addObserver((state) => this.observe(state));
    this.arm();
  }
  get state(): ListScheduleState {
    const r = this.store.record;
    const available = this.updater.state.available && this.store.writable && !this.stopped;
    const due = this.enabled && available && !this.suspended && this.updater.state.status !== 'checking';
    return { enabled: this.enabled, available, nextCheckAt: due ? iso(r.nextAt) : '',
      lastSuccessAt: iso(r.lastSuccess), lastAttemptAt: iso(r.lastAttempt),
      detail: [!available ? 'Automatic checks are unavailable.' : !this.enabled ? 'Automatic checks are off.' : this.suspended ? 'Automatic checks are paused during system suspend.' : this.updater.state.status === 'checking' ? 'A list operation is in progress; automatic checks wait.' : r.result === 'failed' ? 'The last check failed. Current protection remains active; retry uses bounded backoff.' : 'Automatic checks run daily while VOID HORIZON is open.',
        this.store.notice].filter(Boolean).join(' ') };
  }
  setEnabled(enabled: boolean): void {
    if (this.stopped || enabled && !this.state.available) throw new Error('Automatic checks are unavailable');
    if (enabled === this.enabled) return;
    this.enabled = enabled; this.floor = this.clock.now() + STARTUP_GRACE_MS;
    this.arm(); this.changed();
  }
  suspend(): void { this.suspended = true; this.cancel(); this.changed(); }
  resume(): void { if (this.stopped) return; this.suspended = false; this.floor = this.clock.now() + STARTUP_GRACE_MS; this.arm(); this.changed(); }
  dispose(): void { this.stopped = true; this.cancel(); this.detach(); }
  private cancel(): void { this.cancelTimer?.(); this.cancelTimer = undefined; }
  private arm(): void {
    this.cancel();
    if (!this.enabled || this.suspended || !this.state.available || this.updater.state.status === 'checking') return;
    const now = this.clock.now(); const r = this.store.record;
    // Persist first-use grace and cap stale/future dates after clock changes.
    const nextAt = Math.min(now + DAILY_CHECK_MS, Math.max(this.floor, r.nextAt || now + STARTUP_GRACE_MS));
    if (nextAt !== r.nextAt) this.store.save({ ...r, nextAt });
    this.cancelTimer = this.clock.after(Math.max(1, nextAt - now), () => {
      this.cancelTimer = undefined;
      if (!this.enabled || this.suspended || !this.state.available) return;
      if (this.clock.now() < this.store.record.nextAt) { this.arm(); return; }
      // A manual operation starting at this boundary owns the updater; its observer
      // reschedules us. Never start a parallel download or poll a busy updater.
      if (this.updater.state.status === 'checking') return;
      void this.updater.check();
    });
  }
  private observe(state: ListUpdateState): void {
    if (this.stopped) return;
    this.cancel(); const now = this.clock.now(); const r = this.store.record;
    // Turning a list on or off is not a network check: no history, success or backoff.
    if (state.operation === 'select') { this.arm(); this.changed(); return; }
    if (state.status === 'updated' || state.status === 'current') {
      this.store.save({ lastAttempt: now, lastSuccess: now, nextAt: now + DAILY_CHECK_MS, failures: 0, result: 'success' });
    } else if (state.status === 'failed' && state.operation !== 'rollback') {
      const failures = Math.min(6, r.failures + 1);
      this.store.save({ ...r, lastAttempt: now, nextAt: now + Math.min(DAILY_CHECK_MS, RETRY_CHECK_MS * 2 ** (failures - 1)), failures, result: 'failed' });
    }
    if (state.status === 'reverted' || state.status === 'failed' && state.operation === 'rollback') {
      // Respect an explicit rollback for a day; it is not a successful network check.
      this.store.save({ ...r, nextAt: now + DAILY_CHECK_MS, failures: 0, result: 'rollback' });
    }
    this.arm(); this.changed();
  }
}
const iso = (ms: number): string => ms > 0 ? new Date(ms).toISOString() : '';
