/** Bounded, versioned update timestamps only; never browsing data or remote error text. */
import path from 'node:path';
import { errorCode, readVersionedJson, setAside, writeJsonAtomic } from '../json-file';

export interface ScheduleRecord {
  lastAttempt: number; lastSuccess: number; nextAt: number; failures: number;
  result: 'none' | 'success' | 'failed' | 'rollback';
}
const EMPTY: ScheduleRecord = { lastAttempt: 0, lastSuccess: 0, nextAt: 0, failures: 0, result: 'none' };
const valid = (value: unknown): value is ScheduleRecord => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return ['lastAttempt', 'lastSuccess', 'nextAt'].every((key) => typeof r[key] === 'number' && Number.isSafeInteger(r[key]) && r[key] >= 0 && r[key] <= 8_640_000_000_000_000)
    && typeof r['failures'] === 'number' && Number.isInteger(r['failures']) && r['failures'] >= 0 && r['failures'] <= 6
    && typeof r['result'] === 'string' && ['none', 'success', 'failed', 'rollback'].includes(r['result'])
    && Object.keys(r).every((key) => ['schema', ...Object.keys(EMPTY)].includes(key));
};

export class ScheduleStore {
  private current = { ...EMPTY };
  private readOnly = false;
  private diskValid = false;
  private notes = '';
  private writeError = '';
  private constructor(private readonly directory: string) {}
  static open(directory: string): ScheduleStore {
    const store = new ScheduleStore(directory);
    const file = path.join(directory, 'schedule.json');
    const main = readVersionedJson(file, 4096, 1);
    if (main.kind === 'missing') return store;
    if (main.kind === 'newer') {
      store.readOnly = true; store.notes = 'Update schedule was saved by a newer VOID HORIZON; automatic checks are unavailable and that file is unchanged.';
      return store;
    }
    if (main.kind === 'ok' && valid(main.record)) { store.current = copy(main.record); store.diskValid = true; return store; }
    const aside = main.kind === 'ok' || main.regular ? setAside(directory, file, 'schedule', 'unreadable', 'update schedule') : { ok: true, note: '' };
    store.readOnly = !aside.ok;
    const backup = readVersionedJson(path.join(directory, 'schedule.backup.json'), 4096, 1);
    if (backup.kind === 'ok' && valid(backup.record)) store.current = copy(backup.record);
    store.notes = `Update schedule history was invalid; ${store.current.result === 'none' ? 'starting a new schedule' : 'using its backup'}. Protection is unchanged.${aside.note}`;
    return store;
  }
  get record(): ScheduleRecord { return { ...this.current }; }
  get writable(): boolean { return !this.readOnly; }
  get notice(): string { return [this.notes, this.writeError].filter(Boolean).join(' '); }
  save(record: ScheduleRecord): void {
    this.current = { ...record };
    if (this.readOnly) return;
    try {
      writeJsonAtomic(path.join(this.directory, 'schedule.json'), { schema: 1, ...record },
        this.diskValid ? path.join(this.directory, 'schedule.backup.json') : undefined);
      this.diskValid = true; this.writeError = '';
    } catch (error: unknown) { this.writeError = `Update schedule could not be saved (${errorCode(error)}); timing/history apply to this run only.`; }
  }
}
function copy(r: ScheduleRecord): ScheduleRecord {
  return { lastAttempt: r.lastAttempt, lastSuccess: r.lastSuccess, nextAt: r.nextAt, failures: r.failures, result: r.result };
}
