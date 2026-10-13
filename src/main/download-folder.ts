/** Windows folder choices are local paths, never URLs, shares or device namespaces. */
import fs from 'node:fs';
import path from 'node:path';

/** Shape validation only: disconnected drives remain saved and produce an explicit download error. */
export function isDownloadFolderPath(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 4096
    && /^[A-Za-z]:[\\/]/.test(value) && !/[<>"|?*\p{Cc}\p{Cf}]/u.test(value)
    && !value.slice(2).includes(':');
}

/** Native picker answers are revalidated in main; never create a missing selected folder. */
export function chosenDownloadFolder(raw: string): string {
  if (!isDownloadFolderPath(raw)) throw new Error('Choose a folder on a drive letter. Network shares and device paths are not supported.');
  try {
    const normalized = path.win32.normalize(raw);
    const stat = fs.lstatSync(normalized);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('not a regular directory');
    const folder = fs.realpathSync(normalized);
    if (!isDownloadFolderPath(folder)) throw new Error('not a drive-letter folder');
    fs.accessSync(folder, fs.constants.W_OK);
    return folder;
  } catch { throw new Error('The selected download folder is unavailable or not writable. Choose another folder or reset to the default.'); }
}
