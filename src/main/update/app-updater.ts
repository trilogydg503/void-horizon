/**
 * App updates from the owner's home share (docs/UPDATES.md), normal window only.
 *
 * Checks (opt-in, install.json) and downloads run in a killable utility process. A ready
 * update is applied only when the owner chooses Restart: the app starts the verified
 * helper from the new version's folder and quits through the normal path (beforeunload,
 * saved tabs, private cleanup). It never restarts on its own; when audio plays or private
 * windows are open, Restart asks first (Audio is King).
 */
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { utilityProcess } from 'electron';
import type { AppUpdateState } from '../../shared/browser';
import { compareVersions } from './manifest';
import { CANCEL_FILE, clearHandoff, GO_FILE, helperReady, keptPrevious, markStarted, READY_FILE, readResult, reportUnfinishedRestart, saveChecks, STARTED_FILE, writeHandoff, type HelperResult, type InstallLookup, type Installation } from './install-config';
import type { WorkerReply, WorkerRequest } from './share-worker';

export const FIRST_CHECK_MS = 60_000;
export const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const CHECK_TIMEOUT_MS = 45_000;
const DOWNLOAD_IDLE_MS = 60_000;
const QUIT_CANCEL_MS = 30_000;
// BUG-116: how often and how long a version started by the restart helper looks for its result.
const HELPER_POLL_MS = 500;
const HELPER_RESULT_MS = 90_000;
// BUG-156: how long the app waits for a started helper to report that it waits, and when an untaken go note counts.
const HELPER_READY_MS = 20_000;
const UNFINISHED_GO_MS = 5_000;

/** The parts of an Electron UtilityProcess the updater uses (a test seam). */
export interface WorkerProcess {
  postMessage(message: WorkerRequest): void; kill(): boolean;
  on(event: 'message', listener: (message: WorkerReply) => void): this;
  on(event: 'exit', listener: (code: number) => void): this;
}
export interface AppUpdaterOptions {
  readonly lookup: InstallLookup; readonly version: string; readonly electron: string;
  /** The release public key bundled in this build; null when the build has none. */
  readonly publicKeyPem: string | null;
  readonly workerPath: string;
  readonly onChange: () => void;
  /** A native, trusted confirmation; resolves true to go ahead. */
  readonly confirm: (message: string, detail: string, action: string) => Promise<boolean>;
  readonly audible: () => boolean;
  readonly privateWindows: () => number;
  readonly quit: () => void;
  readonly fork?: (workerPath: string) => WorkerProcess;
  readonly spawnHelper?: (helper: string, args: string[]) => void | boolean | Promise<boolean>;
  /** Internal test seam; production waits 20 seconds for the helper's report. */
  readonly helperReadyMs?: number;
  /** Extra helper arguments: an explicit profile folder the next version must reuse. */
  readonly relaunchArgs?: readonly string[];
  /** Internal test seam; production retains the 60-second inactivity limit. */
  readonly downloadIdleMs?: number;
  readonly firstCheckMs?: number; readonly intervalMs?: number;
}
type Pending = { readonly helper: string; readonly target: string; readonly mode: 'update' | 'rollback'; readonly token?: string };

const defaultFork = (workerPath: string): WorkerProcess =>
  utilityProcess.fork(workerPath, [], { serviceName: 'VOID HORIZON updates', stdio: 'ignore' });
/**
 * Start the restart helper hidden so that it outlives this process. A detached
 * powershell.exe exits without running its script, and a plain child dies with the app
 * (Node's job object), so a short trampoline Start-Process'es the helper, which breaks away.
 * Synchronous: at will-quit the windows are closed; this takes well under a second.
 * Absolute Windows PowerShell path: never whatever "powershell" PATH would find.
 */
export function launchHelper(helper: string, args: readonly string[]): boolean {
  const { powershell, argv } = trampoline(helper, args);
  const result = spawnSync(powershell, argv, { stdio: 'ignore', windowsHide: true, timeout: 15_000 });
  // False: the app simply finishes quitting on the current version; nothing was changed.
  return result.status === 0;
}
/** BUG-156: the same launch while the windows are still open, without blocking the main process. */
export function launchHelperAsync(helper: string, args: readonly string[]): Promise<boolean> {
  const { powershell, argv } = trampoline(helper, args);
  return new Promise((resolve) => {
    let timer: NodeJS.Timeout | undefined;
    const done = (ok: boolean): void => { clearTimeout(timer); resolve(ok); };
    try {
      const child = spawn(powershell, argv, { stdio: 'ignore', windowsHide: true });
      timer = setTimeout(() => { child.kill(); done(false); }, 15_000);
      child.once('error', () => done(false));
      child.once('exit', (code) => done(code === 0));
    } catch { done(false); }
  });
}
/** BUG-156: helpers from 0.1.34 on report that they wait; older ones are still started at quit, as they expect. */
export function supportsHandshake(helper: string): boolean {
  try { return fs.readFileSync(helper, 'utf8').includes(READY_FILE); } catch { return false; }
}
function trampoline(helper: string, args: readonly string[]): { powershell: string; argv: string[] } {
  const powershell = path.join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const literal = (value: string): string => `'${value.replaceAll("'", "''")}'`;
  // Start-Process joins ArgumentList with spaces, so each element carries its own double quotes.
  // Backslashes before a closing quote are doubled, or a drive-root "D:\" swallows it (BUG-101).
  const list = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', helper, ...args]
    .map((value) => literal(`"${value.replace(/(\\+)$/, '$1$1')}"`)).join(',');
  return { powershell, argv: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',
    `Start-Process -FilePath ${literal(powershell)} -WindowStyle Hidden -ArgumentList ${list}`] };
}

export class AppUpdater {
  private installation: Installation | undefined;
  private current: AppUpdateState;
  private timer: NodeJS.Timeout | undefined;
  private cancelTimer: NodeJS.Timeout | undefined;
  private worker: WorkerProcess | undefined;
  private pending: Pending | undefined;
  private skip = '';
  private returnable = '';
  private helperTimer: NodeJS.Timeout | undefined;
  private disposed = false;

  constructor(private readonly options: AppUpdaterOptions) {
    this.installation = options.lookup.installed ? options.lookup.installation : undefined;
    const base: AppUpdateState = {
      version: options.version, electron: options.electron, installed: this.installation !== undefined, share: this.installation?.share ?? '',
      checks: this.installation?.checks ?? false, status: 'idle', detail: '', pending: '', progress: 0, checkedAt: '', nextCheckAt: '',
      ...this.reread(),
    };
    if (!options.lookup.installed) this.current = { ...base, status: 'unavailable', detail: options.lookup.reason };
    else if (options.publicKeyPem === null) this.current = { ...base, status: 'unavailable', detail: 'This build has no release key, so it cannot verify updates. Rebuild it after running release:keygen.' };
    else this.current = { ...base, detail: this.idleDetail(base.checks) };
  }

  get state(): AppUpdateState { return this.current; }

  /** Begin automatic checks (when the owner chose them) and tell a waiting restart helper this version started. */
  start(): void {
    if (!this.installation) return;
    // A restart helper deletes the start marker before it starts a version, then waits for it.
    const helperWaits = !fs.existsSync(path.join(this.installation.root, STARTED_FILE));
    const since = Date.now();
    // BUG-156: a go note that no helper took: the last restart stopped as VOID HORIZON closed. About says so.
    try { if (reportUnfinishedRestart(this.installation.root, UNFINISHED_GO_MS)) this.refresh(); } catch { /* Checked again next start. */ }
    try { markStarted(this.installation, process.pid); } catch { /* The helper then reverts; it reports why. */ }
    if (helperWaits) this.awaitHelper(since, since + HELPER_RESULT_MS);
    this.schedule(this.options.firstCheckMs ?? FIRST_CHECK_MS);
  }

  async check(): Promise<void> {
    this.refresh();
    await this.checkFor(this.skip);
  }

  /** BUG-114: after a confirmation, check again without skipping the version the owner switched back from. */
  async returnToNewer(): Promise<void> {
    this.refresh();
    const version = this.current.returnTo;
    if (!this.ready() || !version || this.pending || this.worker || ['checking', 'downloading', 'ready', 'restarting'].includes(this.current.status)) throw new Error('No version to return to');
    const detail = [`VOID HORIZON checks the share's signed ${version} again and verifies every kept file before anything changes. You then choose Restart to switch; nothing restarts on its own.`,
      `Automatic checks never download a version you switched back from; only Return to ${version} does.`].join('\n\n');
    if (!await this.options.confirm(`Return to VOID HORIZON ${version}?`, detail, 'Return')) return;
    await this.checkFor('');
  }

  private async checkFor(skip: string): Promise<void> {
    if (!this.ready() || this.worker || ['checking', 'downloading', 'ready', 'restarting'].includes(this.current.status)) return;
    const installation = this.installation!;
    this.clearSchedule();
    this.set({ status: 'checking', detail: `Checking ${installation.share} for a newer version…`, progress: 0 });
    try {
      const reply = await this.run('check', CHECK_TIMEOUT_MS, () => undefined, skip);
      if (reply.type !== 'checked') throw new Error('unexpected reply');
      const result = reply.result;
      if (result.kind === 'current') this.set({ status: 'current', detail: `VOID HORIZON ${this.options.version} is up to date (the share offers ${result.latest}).` });
      else if (result.kind === 'skipped') this.set({ status: 'current', detail: result.version === this.current.returnTo
        ? `The share offers ${result.version}, which you switched back from. Automatic checks do not download it again; choose Return to ${result.version} to go back to it.`
        : `The share offers ${result.version}, which did not start. Waiting for a newer release.` });
      else {
        this.set({ status: 'downloading', pending: result.version, progress: 0, detail: `Downloading VOID HORIZON ${result.version} from the share…` });
        const done = await this.run('download', this.options.downloadIdleMs ?? DOWNLOAD_IDLE_MS, (progress) => {
          this.set({ progress: progress.total ? progress.done / progress.total : 0, detail: `Downloading VOID HORIZON ${result.version}: ${Math.floor(100 * progress.done / Math.max(progress.total, 1))}%.` });
        }, skip);
        if (done.type !== 'downloaded') throw new Error('unexpected reply');
        this.set({ status: 'ready', pending: done.version, progress: 1, returnTo: '',
          detail: `VOID HORIZON ${done.version} is downloaded and verified. Restart VOID HORIZON to finish; it never restarts on its own.` });
      }
    } catch (error: unknown) {
      this.set({ status: 'failed', pending: '', progress: 0, detail: `${error instanceof Error ? error.message : String(error)} The installed version is unchanged.` });
    } finally {
      // A ready update needs no further checks until the restart; never show a stale next time.
      this.set({ checkedAt: new Date().toISOString(), ...(this.current.status === 'ready' ? { nextCheckAt: '' } : {}) });
      if (this.current.status !== 'ready') this.schedule(this.options.intervalMs ?? CHECK_INTERVAL_MS);
    }
  }

  setChecks(enabled: boolean): void {
    if (!this.installation) throw new Error('Updates are not available for this copy');
    this.installation = saveChecks(this.installation, enabled);
    this.set({ checks: enabled, ...(this.current.status === 'idle' ? { detail: this.idleDetail(enabled) } : {}) });
    if (enabled) this.schedule(this.options.firstCheckMs ?? FIRST_CHECK_MS); else this.clearSchedule();
  }

  /** Owner-initiated only. Asks first when audio plays or private windows are open. */
  async restart(): Promise<void> {
    const installation = this.installation;
    if (!installation || this.current.status !== 'ready' || this.pending) throw new Error('No update is ready');
    const version = this.current.pending;
    const helper = path.join(installation.root, `app-${version}`, 'resources', 'update-helper.ps1');
    if (!fs.existsSync(helper)) { this.set({ status: 'failed', detail: `The downloaded version ${version} has no restart helper; it cannot be applied. The installed version is unchanged.` }); return; }
    const warnings = this.restartWarnings();
    if (warnings && !await this.options.confirm(`Restart VOID HORIZON to finish updating to ${version}?`, warnings, 'Restart now')) return;
    void this.handOver({ helper, target: version, mode: 'update' }, `Restarting into VOID HORIZON ${version}…`);
  }

  /** Switch back to the kept older version, after an explicit confirmation. */
  async rollback(): Promise<void> {
    this.refresh();
    const installation = this.installation;
    if (!installation || !this.current.previous || this.pending || this.worker) throw new Error('No previous version is available');
    const previous = this.current.previous;
    const helper = path.join(installation.active, 'resources', 'update-helper.ps1');
    if (!fs.existsSync(helper)) throw new Error('This version has no restart helper');
    const detail = [`VOID HORIZON restarts with version ${previous}. Version ${this.options.version} stays on disk. Automatic checks will not download it again; About then offers Return to ${this.options.version}.`,
      'Your profile is kept. If the newer version changed a settings format, the older version leaves that file unchanged.', this.restartWarnings()].filter(Boolean).join('\n\n');
    if (!await this.options.confirm(`Switch back to VOID HORIZON ${previous}?`, detail, 'Switch back')) return;
    // BUG-116: never quit for a version that is gone; the helper would refuse and not restart.
    this.refresh();
    if (this.current.previous !== previous) {
      this.set({ detail: `Version ${previous} is no longer kept on this PC, so nothing changed.${this.current.previous ? ` Use previous version now offers ${this.current.previous}.` : ''}` });
      return;
    }
    void this.handOver({ helper, target: previous, mode: 'rollback' }, `Restarting into VOID HORIZON ${previous}…`);
  }

  /** app 'will-quit': the windows really closed, so hand over to the helper now. */
  willQuit(): void {
    const pending = this.pending; const installation = this.installation;
    if (!pending || !installation) return;
    this.pending = undefined;
    if (pending.token) {
      // BUG-156: the helper already waits; it switches only on this note, written as the app really quits.
      try { writeHandoff(installation.root, GO_FILE, pending.token, { version: pending.target, previous: this.options.version, mode: pending.mode }); } catch { /* The helper then changes nothing. */ }
      return;
    }
    void (this.options.spawnHelper ?? launchHelper)(pending.helper, this.helperArgs(pending));
  }

  private helperArgs(pending: Pending): string[] {
    return ['-InstallRoot', this.installation!.root, '-Version', pending.target, '-Mode', pending.mode, '-ParentPid', String(process.pid), ...(this.options.relaunchArgs ?? [])];
  }

  /**
   * BUG-156: start the helper while the windows are still open and quit only once it reports that it waits. A helper
   * that never reports (security software, say) leaves the browser open with a sentence, never closed silently.
   */
  private async handOver(pending: Pending, detail: string): Promise<void> {
    const installation = this.installation!;
    if (!supportsHandshake(pending.helper)) { this.begin(pending, detail); return; }
    const before = this.current.status;
    const token = crypto.randomBytes(16).toString('hex');
    this.pending = { ...pending, token };
    this.clearSchedule();
    this.set({ status: 'restarting', detail: 'Starting the update helper…' });
    let launched: boolean;
    try {
      clearHandoff(installation.root);
      launched = await (this.options.spawnHelper ?? launchHelperAsync)(pending.helper, [...this.helperArgs(pending), '-Token', token]) !== false;
    } catch { launched = false; }
    const deadline = Date.now() + (this.options.helperReadyMs ?? HELPER_READY_MS);
    while (launched && !this.disposed && !helperReady(installation.root, token) && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 100));
    if (this.disposed) return;
    this.pending = undefined;
    if (!launched || !helperReady(installation.root, token)) {
      try { writeHandoff(installation.root, CANCEL_FILE, token); } catch { /* A late helper then times out; it changes nothing without a go note. */ }
      this.set({ status: before === 'ready' ? 'ready' : 'idle', detail: [
        'VOID HORIZON could not start its update helper, so nothing changed and it stays open.',
        `Security software may have stopped the hidden Windows PowerShell that switches versions. The helper's log is update-helper.log in ${installation.root}.`,
        'Try again, or update with an install kit.'].join(' ') });
      if (before !== 'ready') this.schedule(this.options.intervalMs ?? CHECK_INTERVAL_MS);
      return;
    }
    this.begin({ ...pending, token }, detail, before);
  }

  dispose(): void {
    this.disposed = true; this.clearSchedule(); clearTimeout(this.cancelTimer); clearTimeout(this.helperTimer);
    this.worker?.kill(); this.worker = undefined;
  }

  private begin(pending: Pending, detail: string, before = this.current.status): void {
    this.clearSchedule();
    this.pending = pending;
    this.set({ status: 'restarting', detail });
    // A page that asks to stay cancels the quit; nothing then restarts later by surprise.
    this.cancelTimer = setTimeout(() => {
      if (!this.pending || this.disposed) return;
      // BUG-156: the waiting helper stands down at once instead of after its own timeout.
      if (this.pending.token) try { writeHandoff(this.installation!.root, CANCEL_FILE, this.pending.token); } catch { /* It times out instead. */ }
      this.pending = undefined;
      this.set({ status: before === 'ready' ? 'ready' : 'idle', detail: 'The restart was cancelled because a window stayed open. Nothing changed; choose Restart again when ready.' });
    }, QUIT_CANCEL_MS);
    this.options.quit();
  }

  private restartWarnings(): string {
    const notes: string[] = [];
    if (this.options.audible()) notes.push('A tab is playing audio or video; restarting stops it. Saved tabs come back without playing.');
    const privateCount = this.options.privateWindows();
    if (privateCount) notes.push(`${privateCount === 1 ? 'A private window is' : `${privateCount} private windows are`} open; restarting closes ${privateCount === 1 ? 'it' : 'them'} and discards private browsing data.`);
    return notes.join('\n\n');
  }

  /**
   * What the restart helper last reported and kept. BUG-116: the helper writes its result and
   * removes old folders only after this version reports its start, so this is read again then.
   */
  private reread(): Pick<AppUpdateState, 'previous' | 'returnTo' | 'lastResult'> {
    const installation = this.installation;
    if (!installation) return { previous: '', returnTo: '', lastResult: '' };
    const result = readResult(installation.root);
    // A version that failed to start or that the owner rolled back from is not offered again.
    this.skip = result && (result.outcome === 'reverted' || result.outcome === 'rolled-back') && compareVersions(result.version, this.options.version) > 0 ? result.version : '';
    // BUG-114: only an owner-chosen rollback can be undone, and only by an explicit Return.
    this.returnable = result?.outcome === 'rolled-back' && this.skip === result.version ? result.version : '';
    const previous = keptPrevious(installation.root, this.options.version, result);
    this.installation = { ...installation, previous };
    return { previous, returnTo: this.returnable, lastResult: result ? this.describe(result) : '' };
  }
  private refresh(): void {
    if (!this.installation) return;
    const { returnTo, ...kept } = this.reread();
    // A Return already under way (or its ready download) keeps the state it set.
    this.set(['checking', 'downloading', 'ready', 'restarting'].includes(this.current.status) ? kept : { ...kept, returnTo });
  }
  /** BUG-116: re-read once the waiting helper reported on this start (or when it never does). */
  private awaitHelper(since: number, deadline: number): void {
    this.helperTimer = setTimeout(() => {
      this.helperTimer = undefined;
      if (this.disposed || !this.installation) return;
      const result = readResult(this.installation.root);
      if (result && Date.parse(result.at) >= since || Date.now() >= deadline) this.refresh();
      else this.awaitHelper(since, deadline);
    }, HELPER_POLL_MS);
  }

  private ready(): boolean { return this.installation !== undefined && this.options.publicKeyPem !== null && !this.disposed; }

  private run(op: WorkerRequest['op'], idleMs: number, onProgress: (progress: { done: number; total: number }) => void, skip: string): Promise<WorkerReply> {
    const installation = this.installation!;
    const request: WorkerRequest = { op, request: { share: installation.share, publicKeyPem: this.options.publicKeyPem!, installed: this.options.version, skip, root: installation.root, active: installation.active } };
    return new Promise((resolve, reject) => {
      const worker = (this.options.fork ?? defaultFork)(this.options.workerPath);
      this.worker = worker;
      let settled = false; let idle: NodeJS.Timeout;
      const finish = (error: Error | undefined, reply?: WorkerReply): void => {
        if (settled) return;
        settled = true; clearTimeout(idle); if (this.worker === worker) this.worker = undefined;
        worker.kill();
        if (error) reject(error); else resolve(reply!);
      };
      const arm = (): void => { clearTimeout(idle); idle = setTimeout(() => finish(new Error('The update share did not answer in time.')), idleMs); };
      worker.on('message', (reply) => {
        if (reply.type === 'progress') { arm(); if (Number.isFinite(reply.done) && Number.isFinite(reply.total)) onProgress(reply); return; }
        if (reply.type === 'error') finish(new Error(typeof reply.message === 'string' ? reply.message.slice(0, 500) : 'The update failed.'));
        else finish(undefined, reply);
      });
      worker.on('exit', () => finish(new Error('The update process stopped unexpectedly.')));
      arm();
      worker.postMessage(request);
    });
  }

  private schedule(ms: number): void {
    this.clearSchedule();
    if (!this.ready() || !this.installation!.checks) { this.set({ nextCheckAt: '' }); return; }
    this.timer = setTimeout(() => { this.timer = undefined; void this.check(); }, ms);
    this.set({ nextCheckAt: new Date(Date.now() + ms).toISOString() });
  }
  private clearSchedule(): void { clearTimeout(this.timer); this.timer = undefined; }

  private idleDetail(checks: boolean): string {
    return checks ? 'Checks your update share automatically every 6 hours. Updates are verified with this installation\'s release key.' : 'Automatic checks are off. Use Check now to look for a newer version on your share.';
  }
  private describe(result: HelperResult): string {
    const at = new Date(result.at).toLocaleString();
    switch (result.outcome) {
      case 'updated': return result.version === this.options.version ? `Updated to ${result.version} on ${at}.${result.previous ? ` ${result.previous} is kept for Use previous version.` : ''}` : '';
      // Once the newer version runs again (BUG-114 Return or a reinstall), these notes are stale.
      case 'reverted': return compareVersions(result.version, this.options.version) > 0 ? `Version ${result.version} did not start on ${at}, so VOID HORIZON went back to ${result.previous}. It is not offered again; a newer release will be.` : '';
      case 'rolled-back': return compareVersions(result.version, this.options.version) > 0 ? `You switched back from ${result.version} to ${result.previous} on ${at}. Automatic checks do not offer ${result.version} again; Return to ${result.version} goes back to it.` : '';
      default: return `The last restart on ${at} could not finish: ${result.detail}`;
    }
  }
  private set(changes: Partial<AppUpdateState>): void {
    if (this.disposed) return;
    this.current = { ...this.current, ...changes };
    this.options.onChange();
  }
}
