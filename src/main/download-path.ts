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
