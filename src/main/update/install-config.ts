/**
 * The installation this process runs from (docs/UPDATES.md): `<root>\current` is a
 * junction to `<root>\app-<version>`, and `<root>\install.json` holds the share and the
 * owner's automatic-check choice. Anything else (source runs, the repository release
 * folder) is "not installed from a share" and never updates itself.
 */
import fs from 'node:fs';
import path from 'node:path';
import { readVersionedJson, writeJsonAtomic } from '../json-file';
import { compareVersions, parseVersion } from './manifest';

export const INSTALL_FILE = 'install.json';
export const STARTED_FILE = 'update-started.json';
export const RESULT_FILE = 'update-result.json';
/** BUG-156: the restart handshake. The helper reports that it waits; the app confirms as it quits, or cancels. */
export const READY_FILE = 'update-helper-ready.json';
export const GO_FILE = 'update-go.json';
export const CANCEL_FILE = 'update-helper-cancel.json';
const MAX_CONFIG_BYTES = 16 * 1024;
const APP_DIR = /^app-((?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5}))$/;

export interface Installation {
  readonly root: string; readonly active: string; readonly version: string;
  readonly share: string; readonly checks: boolean;
  /** Highest kept version below the active one, for Use previous version; '' when none. */
  readonly previous: string;
}
export type InstallLookup = { readonly installed: true; readonly installation: Installation } | { readonly installed: false; readonly reason: string };

const NOT_INSTALLED = 'This copy was not installed from an update share, so it does not update itself. See docs/UPDATES.md to install it from your home share.';

/** Where this process runs from; `exe` is process.execPath of the packaged app. */
export function findInstallation(exe: string, version: string, packaged: boolean): InstallLookup {
  if (!packaged) return { installed: false, reason: NOT_INSTALLED };
  const launchDir = path.dirname(exe);
  const root = path.dirname(launchDir);
  let active: string;
  try { active = fs.realpathSync.native(launchDir); } catch { return { installed: false, reason: NOT_INSTALLED }; }
  const match = APP_DIR.exec(path.basename(active));
  if (!match || path.dirname(active).toLowerCase() !== fs.realpathSync.native(root).toLowerCase()) return { installed: false, reason: NOT_INSTALLED };
  if (match[1] !== version) return { installed: false, reason: `The install folder app-${match[1]} does not match this version (${version}); automatic updates are off until it is reinstalled.` };
  const read = readVersionedJson(path.join(root, INSTALL_FILE), MAX_CONFIG_BYTES, 1);
  if (read.kind !== 'ok') return { installed: false, reason: `${INSTALL_FILE} is ${read.kind === 'missing' ? 'missing' : read.kind === 'newer' ? 'from a newer version' : `unreadable (${read.reason})`}; run install.ps1 from the share again to repair it.` };
  const { share, checks } = read.record;
  if (typeof share !== 'string' || share.length === 0 || share.length > 400 || typeof checks !== 'boolean' || !path.isAbsolute(share)) {
    return { installed: false, reason: `${INSTALL_FILE} is not valid; run install.ps1 from the share again to repair it.` };
  }
  return { installed: true, installation: { root, active, version, share, checks, previous: previousVersion(root, version) } };
}

/** Kept `app-<version>` folders below `version` that contain the browser; the highest wins. */
export function previousVersion(root: string, version: string): string {
  let best = '';
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch { return ''; }
  for (const entry of entries) {
    const match = entry.isDirectory() ? APP_DIR.exec(entry.name) : null;
    if (!match || compareVersions(match[1]!, version) >= 0 || best && compareVersions(match[1]!, best) <= 0) continue;
    if (fs.existsSync(path.join(root, entry.name, 'VOID HORIZON.exe'))) best = match[1]!;
  }
  return best;
}

/**
 * BUG-116: the version Use previous version switches to. After an update to `version` the
 * helper keeps only the folder it reports as `previous` and removes the others, possibly while
 * this version already runs. Otherwise the highest kept folder below `version`.
 */
export function keptPrevious(root: string, version: string, result: HelperResult | undefined): string {
  if (result?.outcome !== 'updated' || result.version !== version) return previousVersion(root, version);
  const kept = result.previous !== '' && compareVersions(result.previous, version) < 0 && fs.existsSync(path.join(root, `app-${result.previous}`, 'VOID HORIZON.exe'));
  return kept ? result.previous : '';
}

/** The owner's automatic-check choice; the share path is never changed by the app. */
export function saveChecks(installation: Installation, checks: boolean): Installation {
  writeJsonAtomic(path.join(installation.root, INSTALL_FILE), { schema: 1, share: installation.share, checks }, undefined, MAX_CONFIG_BYTES);
  return { ...installation, checks };
}

/** Tells a waiting restart helper that this version started (docs/UPDATES.md step 4). */
export function markStarted(installation: Installation, pid: number): void {
  writeJsonAtomic(path.join(installation.root, STARTED_FILE), { schema: 1, version: installation.version, pid }, undefined, MAX_CONFIG_BYTES);
}

/** BUG-156: the waiting helper's report for this restart's token. */
export function helperReady(root: string, token: string): boolean {
  const read = readVersionedJson(path.join(root, READY_FILE), MAX_CONFIG_BYTES, 1);
  return read.kind === 'ok' && read.record['token'] === token;
}
export function writeHandoff(root: string, file: typeof GO_FILE | typeof CANCEL_FILE, token: string, extra: Record<string, string> = {}): void {
  writeJsonAtomic(path.join(root, file), { schema: 1, token, at: new Date().toISOString(), ...extra }, undefined, MAX_CONFIG_BYTES);
}
export function clearHandoff(root: string): void {
  for (const file of [READY_FILE, GO_FILE, CANCEL_FILE]) fs.rmSync(path.join(root, file), { force: true });
}
/** True while a restart helper holds its lock (it opens it without sharing). */
export function helperRunning(root: string): boolean {
  let handle: number | undefined;
  try { handle = fs.openSync(path.join(root, 'update-helper.lock'), 'r+'); return false; }
  catch (error: unknown) { return ['EBUSY', 'EPERM', 'EACCES'].includes((error as NodeJS.ErrnoException).code ?? ''); }
  finally { if (handle !== undefined) fs.closeSync(handle); }
}
/** BUG-156: the switch the restart helper gives each version it starts. */
export const RESTART_SWITCH = 'void-horizon-restart';
/**
 * BUG-156: true for a launch by hand (shortcut, taskbar) while a restart helper switches versions. Such a launch
 * must not start a browser: it would block or undo the switch. The helper's own start carries RESTART_SWITCH.
 */
export function restartUnderWay(root: string, startedByHelper: boolean): boolean {
  return !startedByHelper && helperRunning(root);
}
/**
 * BUG-156: a go note that no helper took (older than `minAgeMs`, no helper running) means the helper stopped when
 * VOID HORIZON closed. Record it as a failed restart so About says so; true when one was recorded.
 */
export function reportUnfinishedRestart(root: string, minAgeMs: number, now = Date.now()): boolean {
  const file = path.join(root, GO_FILE);
  const read = readVersionedJson(file, MAX_CONFIG_BYTES, 1);
  if (read.kind === 'missing') return false;
  const record: Record<string, unknown> = read.kind === 'ok' ? read.record : {};
  const { version, previous, at, mode } = record;
  const when = typeof at === 'string' ? Date.parse(at) : NaN;
  if (read.kind === 'ok' && (!Number.isNaN(when) && now - when < minAgeMs || helperRunning(root))) return false;
  fs.rmSync(file, { force: true });
  if (!parseVersion(version) || typeof previous !== 'string' || previous !== '' && !parseVersion(previous)) return false;
  writeJsonAtomic(path.join(root, RESULT_FILE), {
    schema: 1, outcome: 'failed', version, previous, at: new Date(Number.isNaN(when) ? now : when).toISOString(),
    detail: `The ${mode === 'rollback' ? 'switch-back' : 'update'} helper stopped when VOID HORIZON closed, so nothing was changed. Its log is update-helper.log in the install folder.`,
  }, undefined, MAX_CONFIG_BYTES);
  return true;
}

export interface HelperResult { readonly outcome: 'updated' | 'reverted' | 'rolled-back' | 'failed'; readonly version: string; readonly previous: string; readonly at: string; readonly detail: string }
/** The last restart helper report, or undefined when there is none or it is not valid. */
export function readResult(root: string): HelperResult | undefined {
  const read = readVersionedJson(path.join(root, RESULT_FILE), MAX_CONFIG_BYTES, 1);
  if (read.kind !== 'ok') return undefined;
  const { outcome, version, previous, at, detail } = read.record;
  if (outcome !== 'updated' && outcome !== 'reverted' && outcome !== 'rolled-back' && outcome !== 'failed') return undefined;
  if (!parseVersion(version) || typeof previous !== 'string' || previous !== '' && !parseVersion(previous)) return undefined;
  if (typeof at !== 'string' || Number.isNaN(Date.parse(at)) || typeof detail !== 'string' || detail.length > 500) return undefined;
  return { outcome, version: version as string, previous, at, detail };
}
