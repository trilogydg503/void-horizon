"""Align bounded library readers/writers with the supported 5000-entry capacity."""
from patchlib import apply

apply('BUG-050 fix', [
    ('src/main/bookmarks.ts', 'const MAX_BYTES = 4 * 1024 * 1024;', """// 5000 entries fit even with 2048-character canonical URLs (ASCII, <=2 JSON bytes
// per character), 300-code-point titles (<=6 JSON/UTF-8 bytes per code point),
// timestamps and formatting. Keep reads bounded and enforce this cap before writes.
export const LIBRARY_MAX_BYTES = 32 * 1024 * 1024;
const MAX_BYTES = LIBRARY_MAX_BYTES;"""),
    ('src/main/bookmarks.ts', '''      writeJsonAtomic(path.join(this.directory, BOOKMARKS_FILE), data,
        this.onDiskValid ? path.join(this.directory, BOOKMARKS_BACKUP) : undefined);''', '''      writeJsonAtomic(path.join(this.directory, BOOKMARKS_FILE), data,
        this.onDiskValid ? path.join(this.directory, BOOKMARKS_BACKUP) : undefined, MAX_BYTES);'''),
    ('src/main/bookmarks.ts', '''        this.onDiskValid ? path.join(this.directory, BOOKMARKS_BACKUP) : undefined);
      this.onDiskValid = true;''', '''        this.onDiskValid ? path.join(this.directory, BOOKMARKS_BACKUP) : undefined, MAX_BYTES);
      this.onDiskValid = true;'''),
    ('src/main/history.ts', "import { libraryTitle, libraryUrl } from './bookmarks';", "import { LIBRARY_MAX_BYTES, libraryTitle, libraryUrl } from './bookmarks';"),
    ('src/main/history.ts', 'const MAX_BYTES = 8 * 1024 * 1024;', 'const MAX_BYTES = LIBRARY_MAX_BYTES;'),
    ('src/main/history.ts', '{ schema: SCHEMA, entries: this.entries.map(({ url, title, visitedAt }) => ({ url, title, visitedAt })) });', '{ schema: SCHEMA, entries: this.entries.map(({ url, title, visitedAt }) => ({ url, title, visitedAt })) }, undefined, MAX_BYTES);'),
    ('src/main/json-file.ts', 'export function writeJsonAtomic(file: string, value: unknown, backup?: string): void {\n  const temporary', """export function writeJsonAtomic(file: string, value: unknown, backup?: string, maxBytes = Infinity): void {
  const serialized = `${JSON.stringify(value, null, 2)}\\n`;
  if (Buffer.byteLength(serialized, 'utf8') > maxBytes) throw new RangeError('Saved JSON exceeds its reader size limit');
  const temporary"""),
    ('src/main/json-file.ts', "fs.writeFileSync(handle, `${JSON.stringify(value, null, 2)}\\n`, 'utf8');", "fs.writeFileSync(handle, serialized, 'utf8');"),
])
