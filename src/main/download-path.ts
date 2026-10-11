import fs from 'node:fs';
import path from 'node:path';

/** Server filenames are labels, never paths. Preserve a short extension when shortening. */
export function safeDownloadName(input: string): string {
  let name = input.normalize('NFKC').replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu, '_').trim().replace(/^[. ]+|[. ]+$/g, '');
  if (!name) name = 'download';
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = `_${name}`;
  const extension = path.extname(name).slice(0, 20);
  const stem = name.slice(0, name.length - path.extname(name).length);
  return [...stem].slice(0, 100).join('') + extension;
}

/** Reserve with exclusive creation: existing files, links and simultaneous downloads are skipped. */
export function reserveDownload(folder: string, input: string): string {
  fs.mkdirSync(folder, { recursive: true });
  if (!fs.lstatSync(folder).isDirectory() || fs.lstatSync(folder).isSymbolicLink()) throw new Error('Download folder must be a regular directory');
  const root = fs.realpathSync(folder);
  const name = safeDownloadName(input);
  const extension = path.extname(name);
  const stem = name.slice(0, name.length - extension.length);
  for (let index = 0; index < 1000; index++) {
    const target = path.join(root, index === 0 ? name : `${stem} (${index})${extension}`);
    if (path.dirname(target) !== root) throw new Error('Invalid download path');
    try {
      fs.closeSync(fs.openSync(target, 'wx'));
      return target;
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
  throw new Error('Too many files with this name');
}

/** UI source labels omit credentials, query strings and fragments. Full retry URLs stay in main. */
export function downloadSource(raw: string): string {
  try {
    const url = new URL(raw); url.username = ''; url.password = ''; url.search = ''; url.hash = '';
    return url.href.slice(0, 2048).replace(/[\p{Cc}\p{Cf}]/gu, '');
  } catch { return 'Unknown source'; }
}

const DRIVE_PATH = /^[A-Za-z]:\\/;
const code = (error: unknown): string | undefined => (error as NodeJS.ErrnoException).code;

/**
 * A native Save As answer is still checked: an absolute drive-letter path in an existing
 * folder. Network shares and device namespaces are refused. The name is made safe like a
 * server name, so `a.txt:stream` cannot select an alternate data stream.
 */
export function chosenDestination(raw: string): { folder: string; name: string; renamed: boolean } {
  if (raw.length === 0 || raw.length > 4096 || /\p{Cc}/u.test(raw)) throw new Error('The chosen location is not a valid file path.');
  const normalized = path.win32.normalize(raw);
  if (!DRIVE_PATH.test(normalized)) throw new Error('Network and device paths are not supported; choose a folder on a drive letter.');
  const original = path.win32.basename(normalized);
  const name = safeDownloadName(original);
  let folder: string;
  try { folder = fs.realpathSync(path.win32.dirname(normalized)); } catch { throw new Error('The chosen folder is not available.'); }
  if (!DRIVE_PATH.test(folder) || !fs.statSync(folder).isDirectory()) throw new Error('The chosen folder is not available.');
  return { folder, name, renamed: name !== original };
}

/** What a chosen name is now: absent, a regular file (replaceable after Windows' prompt) or anything else. */
export function destinationKind(folder: string, name: string): 'absent' | 'file' | 'other' {
  try { return fs.lstatSync(path.join(folder, name)).isFile() ? 'file' : 'other'; }
  catch (error: unknown) { if (code(error) === 'ENOENT') return 'absent'; throw error; }
}

/**
 * Move a finished staging file to `folder/name`. Without `replace`, an existing name is never
 * overwritten: ` (1)`, ` (2)`... are tried with exclusive creation. With `replace` (the owner
 * confirmed Windows' overwrite prompt) only a regular file is replaced. On one NTFS volume the
 * file itself moves (hard link or rename), so its Zone.Identifier stream moves with it; across
 * volumes it is copied and that marking is checked explicitly. `copy` forces that path (tests).
 */
export function placeDownload(source: string, folder: string, name: string, replace: boolean, copy = false): { path: string; replaced: boolean; zoneKept: boolean } {
  const root = fs.realpathSync(folder);
  if (!fs.statSync(root).isDirectory()) throw new Error('The destination must be a folder');
  const safe = safeDownloadName(name);
  const target = path.join(root, safe);
  if (path.dirname(target) !== root) throw new Error('Invalid download path');
  if (path.resolve(source).toLowerCase() === target.toLowerCase()) return { path: source, replaced: false, zoneKept: true };
  const existing = replace ? destinationKind(root, safe) : 'absent';
  if (existing === 'other') throw new Error('The chosen name is no longer a regular file');
  if (existing === 'file') {
    if (!copy) {
      try { fs.renameSync(source, target); return { path: target, replaced: true, zoneKept: true }; }
      catch (error: unknown) { if (code(error) !== 'EXDEV') throw error; }
    }
    fs.copyFileSync(source, target);
    return { path: target, replaced: true, zoneKept: finishCopy(source, target) };
  }
  const extension = path.extname(safe);
  const stem = safe.slice(0, safe.length - extension.length);
  for (let index = 0; index < 1000; index++) {
    const candidate = path.join(root, index === 0 ? safe : `${stem} (${index})${extension}`);
    if (!copy) {
      try { fs.linkSync(source, candidate); removeQuietly(source); return { path: candidate, replaced: false, zoneKept: true }; }
      catch (error: unknown) { if (code(error) === 'EEXIST') continue; }
    }
    // No hard link (another volume or file system): an exclusive copy never overwrites either.
    try { fs.copyFileSync(source, candidate, fs.constants.COPYFILE_EXCL); }
    catch (error: unknown) { if (code(error) === 'EEXIST') continue; throw error; }
    return { path: candidate, replaced: false, zoneKept: finishCopy(source, candidate) };
  }
  throw new Error('Too many files with this name');
}

/** After a copy: restore Windows' Internet-zone stream if missing, then drop the source. False if it could not be kept. */
function finishCopy(source: string, target: string): boolean {
  let zone: Buffer | undefined;
  try { zone = fs.readFileSync(`${source}:Zone.Identifier`); } catch { zone = undefined; }
  let kept = zone === undefined;
  if (zone !== undefined) {
    try { kept = fs.readFileSync(`${target}:Zone.Identifier`).equals(zone); } catch { kept = false; }
    if (!kept) try { fs.writeFileSync(`${target}:Zone.Identifier`, zone); kept = true; } catch { kept = false; }
  }
  removeQuietly(source);
  return kept;
}

function removeQuietly(file: string): void {
  try { fs.rmSync(file); } catch { /* A leftover staging file stays visible as Unconfirmed. */ }
}
