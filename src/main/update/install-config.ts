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
