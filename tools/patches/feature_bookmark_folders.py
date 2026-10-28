from patchlib import apply

apply('feature_bookmark_folders', [
    ('src/main/bookmarks.ts', 'const SCHEMA = 1;', 'const SCHEMA = 2;'),
    ('src/main/bookmarks.ts', 'export interface Bookmark { readonly id: number; readonly url: string; readonly title: string; readonly addedAt: number }',
     '''export interface Bookmark { readonly id: number; readonly url: string; readonly title: string; readonly addedAt: number; readonly folderId?: number }
export interface BookmarkFolder { readonly id: number; readonly name: string }
export const MAX_BOOKMARK_FOLDERS = 200;
export function folderName(raw: string): string {
  const name = raw.replace(/[\\p{Cc}\\p{Cf}]/gu, ' ').replace(/\\s+/g, ' ').trim();
  if (!name || [...name].length > 80) throw new Error('Folder names need 1 to 80 characters');
  return name;
}'''),
    ('src/main/bookmarks.ts', '  private nextId = 1;',
     '  private nextId = 1;\n  private folders: BookmarkFolder[] = [];\n  private folderSchema = false;\n  private nextFolderId = 1;'),
    ('src/main/bookmarks.ts', "    let dropped = Object.keys(record).some((key) => key !== 'schema' && key !== 'bookmarks') ? 1 : 0;",
     '''    this.folderSchema = record['schema'] === 2;
    let dropped = Object.keys(record).some((key) => !['schema', 'bookmarks', ...(this.folderSchema ? ['folders'] : [])].includes(key)) ? 1 : 0;
    if (this.folderSchema) {
      const folders = record['folders'];
      if (!Array.isArray(folders)) dropped++;
      else for (const raw of folders as unknown[]) {
        const item = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {};
        const id = item['id']; const name = item['name'];
        let validName = false;
        try { validName = typeof name === 'string' && folderName(name) === name; } catch { /* Invalid saved name. */ }
        if (!Number.isSafeInteger(id) || (id as number) <= 0 || (id as number) > 1000000000 || !validName
          || Object.keys(item).sort().join(',') !== 'id,name' || this.folders.length >= MAX_BOOKMARK_FOLDERS
          || this.folders.some(f => f.id === id || f.name.toLowerCase() === (name as string).toLowerCase())) { dropped++; continue; }
        this.folders.push({ id: id as number, name: name as string });
        this.nextFolderId = Math.max(this.nextFolderId, (id as number) + 1);
      }
    }'''),
    ('src/main/bookmarks.ts', "      this.items.push({ id: this.nextId++, url, title: item['title'], addedAt });",
     "      const folderId = item['folderId'];\n      const folder = this.folderSchema && this.folders.some(f => f.id === folderId) ? folderId as number : undefined;\n      if (folderId !== undefined && folder === undefined) dropped++;\n      this.items.push({ id: this.nextId++, url, title: item['title'], addedAt, ...(folder !== undefined ? { folderId: folder } : {}) });"),
    ('src/main/bookmarks.ts', '  has(url: string): boolean {',
     '''  listFolders(): BookmarkFolder[] { return this.folders.map(f => ({ ...f })); }

  createFolder(raw: string): number {
    const name = this.validFolderName(raw);
    if (this.folders.length >= MAX_BOOKMARK_FOLDERS || this.nextFolderId > 1000000000) throw new Error('The folder limit has been reached');
    const id = this.nextFolderId++;
    this.folders.push({ id, name }); this.folderSchema = true; this.persist(); return id;
  }

  renameFolder(id: number, raw: string): void {
    if (!this.folders.some(f => f.id === id)) throw new Error('Unknown bookmark folder');
    const name = this.validFolderName(raw, id);
    this.folders = this.folders.map(f => f.id === id ? { id, name } : f); this.persist();
  }

  removeFolder(id: number): void {
    if (!this.folders.some(f => f.id === id)) throw new Error('Unknown bookmark folder');
    this.folders = this.folders.filter(f => f.id !== id);
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i]!;
      if (item.folderId === id) { const { id: bookmarkId, url, title, addedAt } = item; this.items[i] = { id: bookmarkId, url, title, addedAt }; }
    }
    this.persist();
  }

  move(id: number, folderId: number): void {
    const index = this.items.findIndex(item => item.id === id);
    if (index < 0 || folderId !== 0 && !this.folders.some(f => f.id === folderId)) throw new Error('Unknown bookmark or folder');
    const item = this.items[index]!;
    const { url, title, addedAt } = item;
    this.items[index] = { id, url, title, addedAt, ...(folderId ? { folderId } : {}) };
    this.folderSchema = true; this.persist();
  }

  private validFolderName(raw: string, except?: number): string {
    const name = folderName(raw);
    if (this.folders.some(f => f.id !== except && f.name.toLowerCase() === name.toLowerCase())) throw new Error('A folder already has this name');
    return name;
  }

  private data(items = this.items): object {
    return { schema: this.folderSchema ? 2 : 1, ...(this.folderSchema ? { folders: this.folders } : {}),
      bookmarks: items.map(({ url, title, addedAt, folderId }) => ({ url, title, addedAt, ...(folderId !== undefined ? { folderId } : {}) })) };
  }

  has(url: string): boolean {'''),
    ('src/main/bookmarks.ts', '    const data = { schema: SCHEMA, bookmarks: next.map(({ url, title, addedAt }) => ({ url, title, addedAt })) };',
     '    const data = this.data(next);'),
    ('src/main/bookmarks.ts', '        { schema: SCHEMA, bookmarks: this.items.map(({ url, title, addedAt }) => ({ url, title, addedAt })) },',
     '        this.data(),'),
    ('test/unit/library.test.ts', 'const future = JSON.stringify({ schema: 2, folders: [] });',
     'const future = JSON.stringify({ schema: 3, folders: [] });'),
])
