from patchlib import apply, already_applied

already_applied('feature_bookmark_controls', [('src/main/browser-shell.ts', 'this.bookmarkExporter ='), ('src/ui/browser.ts', 'function folderOptions('), ('src/shared/browser.ts', 'bookmark-folder-create')])

apply('feature_bookmark_controls', [
    ('src/shared/browser.ts', "'bookmark-import-choose' | 'bookmark-import-cancel' }", "'bookmark-import-choose' | 'bookmark-import-cancel' | 'bookmark-export' }"),
    ('src/shared/browser.ts', "  | { action: 'bookmark-import-confirm'; token: string }", "  | { action: 'bookmark-import-confirm'; token: string }\n  | { action: 'bookmark-folder-create'; name: string }\n  | { action: 'bookmark-folder-rename'; id: number; name: string }\n  | { action: 'bookmark-folder-remove'; id: number }\n  | { action: 'bookmark-move'; id: number; folderId: number }"),
    ('src/shared/browser.ts', 'export interface LibraryEntry { id: number; url: string; title: string; time: number }',
     'export interface LibraryEntry { id: number; url: string; title: string; time: number; folderId?: number }'),
    ('src/shared/browser.ts', '  bookmarkCount: number;', '  bookmarkCount: number;\n  folders: Array<{ id: number; name: string }>;\n  bookmarkExport: { busy: boolean; detail: string } | null;'),
    ('src/shared/browser.ts', "case 'bookmark-import-choose': case 'bookmark-import-cancel':", "case 'bookmark-import-choose': case 'bookmark-import-cancel': case 'bookmark-export':"),
    ('src/shared/browser.ts', "    case 'bookmark-import-confirm':", """    case 'bookmark-folder-create':
      if (keys === 'action,name' && typeof record['name'] === 'string' && record['name'].length <= 160)
        return { action: 'bookmark-folder-create', name: record['name'] };
      break;
    case 'bookmark-folder-rename':
      if (keys === 'action,id,name' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 && typeof record['name'] === 'string' && record['name'].length <= 160)
        return { action: 'bookmark-folder-rename', id: record['id'] as number, name: record['name'] };
      break;
    case 'bookmark-move':
      if (keys === 'action,folderId,id' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 && Number.isSafeInteger(record['folderId']) && (record['folderId'] as number) >= 0)
        return { action: 'bookmark-move', id: record['id'] as number, folderId: record['folderId'] as number };
      break;
    case 'bookmark-import-confirm':"""),
    ('src/shared/browser.ts', "case 'bookmark-toggle': case 'bookmark-open': case 'bookmark-remove':", "case 'bookmark-toggle': case 'bookmark-open': case 'bookmark-remove': case 'bookmark-folder-remove':"),
    ('src/main/browser-shell.ts', "import { BookmarkImporter } from './bookmark-import';", "import { BookmarkImporter } from './bookmark-import';\nimport { BookmarkExporter } from './bookmark-export';"),
    ('src/main/browser-shell.ts', '  private readonly bookmarkImporter: BookmarkImporter | undefined;', '  private readonly bookmarkImporter: BookmarkImporter | undefined;\n  private readonly bookmarkExporter: BookmarkExporter | undefined;'),
    ('src/main/browser-shell.ts', '    this.bookmarkImporter = library ? new BookmarkImporter(this.window, library.bookmarks, () => this.publish()) : undefined;',
     '    this.bookmarkImporter = library ? new BookmarkImporter(this.window, library.bookmarks, () => this.publish()) : undefined;\n    this.bookmarkExporter = library ? new BookmarkExporter(this.window, library.bookmarks, () => this.publish()) : undefined;'),
    ('src/main/browser-shell.ts', "      case 'bookmark-import-choose':", """      case 'bookmark-folder-create': case 'bookmark-folder-rename': case 'bookmark-folder-remove': case 'bookmark-move': case 'bookmark-export': {
        const store = this.requireLibrary().bookmarks;
        if (this.openPanel() !== 'bookmarks' || this.closing || this.window.isDestroyed()) throw new Error('Open Bookmarks first');
        if (command.action === 'bookmark-folder-create') store.createFolder(command.name);
        else if (command.action === 'bookmark-folder-rename') store.renameFolder(command.id, command.name);
        else if (command.action === 'bookmark-folder-remove') store.removeFolder(command.id);
        else if (command.action === 'bookmark-move') store.move(command.id, command.folderId);
        else this.bookmarkExporter!.choose();
        break;
      }
      case 'bookmark-import-choose':"""),
    ('src/main/browser-shell.ts', "bookmarks: [], bookmarkCount: 0, history:", "bookmarks: [], bookmarkCount: 0, folders: [], bookmarkExport: null, history:"),
    ('src/main/browser-shell.ts', 'time: item.addedAt })) : [],', 'time: item.addedAt, ...(item.folderId !== undefined ? { folderId: item.folderId } : {}) })) : [],'),
    ('src/main/browser-shell.ts', '      bookmarkCount: library.bookmarks.size,', '      bookmarkCount: library.bookmarks.size,\n      folders: panel === \'bookmarks\' ? library.bookmarks.listFolders() : [],\n      bookmarkExport: this.bookmarkExporter?.state() ?? null,'),
    ('src/ui/index.html', '    <div class="panel-row"><button id="bookmark-import-choose" type="button">Import bookmark HTML…</button></div>',
     '''    <div class="panel-row"><button id="bookmark-import-choose" type="button">Import bookmark HTML…</button><button id="bookmark-export" type="button">Export bookmark HTML…</button></div>
    <p id="bookmark-export-note" role="status" class="muted"></p>
    <label for="bookmark-folder-filter">Folder</label>
    <select id="bookmark-folder-filter" aria-label="Bookmark folder"></select>
    <label for="bookmark-folder-name">New or renamed folder name</label>
    <input id="bookmark-folder-name" maxlength="160" autocomplete="off" placeholder="Folder name">
    <div class="panel-row"><button id="bookmark-folder-create" type="button">Create folder</button><button id="bookmark-folder-rename" type="button">Rename folder</button><button id="bookmark-folder-remove" type="button">Delete folder (keeps bookmarks)</button></div>'''),
    ('src/ui/browser.ts', 'let confirmingClear = false;', 'let confirmingClear = false;\nlet bookmarkFolder = -1;'),
    ('src/ui/browser.ts', "function renderEntries(listId: string, entries: readonly LibraryEntryView[], kind: 'bookmark' | 'history'): void {", """function folderOptions(select: HTMLSelectElement, folders: BrowserState['library']['folders'], all = false): void {
  const signature = JSON.stringify(folders);
  if (select.dataset['folders'] === signature) return;
  select.dataset['folders'] = signature; select.replaceChildren();
  for (const folder of [...(all ? [{ id: -1, name: 'All bookmarks' }] : []), { id: 0, name: 'Unfiled' }, ...folders]) {
    const option = document.createElement('option'); option.value = String(folder.id); option.textContent = folder.name; select.append(option);
  }
}
function renderEntries(listId: string, entries: readonly LibraryEntryView[], kind: 'bookmark' | 'history', folders: BrowserState['library']['folders'] = []): void {"""),
    ('src/ui/browser.ts', '    // Keep server order (newest first) without rebuilding rows.', """    if (kind === 'bookmark') {
      let select = row.querySelector<HTMLSelectElement>('[data-folder]');
      if (!select) {
        select = document.createElement('select'); select.dataset['folder'] = '';
        select.onchange = () => { void command({ action: 'bookmark-move', id: entry.id, folderId: Number(select!.value) }); };
        row.append(select);
      }
      folderOptions(select, folders); select.value = String(entry.folderId ?? 0);
      select.setAttribute('aria-label', `Folder for ${entry.title}`);
    }
    // Keep server order (newest first) without rebuilding rows."""),
    ('src/ui/browser.ts', "  renderEntries('bookmark-list', library.bookmarks, 'bookmark');", """  if (bookmarkFolder > 0 && !library.folders.some(f => f.id === bookmarkFolder)) bookmarkFolder = -1;
  const folderSelect = element<HTMLSelectElement>('bookmark-folder-filter');
  folderOptions(folderSelect, library.folders, true); folderSelect.value = String(bookmarkFolder);
  for (const action of ['rename', 'remove']) element<HTMLButtonElement>(`bookmark-folder-${action}`).disabled = bookmarkFolder <= 0;
  element<HTMLButtonElement>('bookmark-export').disabled = !library.bookmarkExport || library.bookmarkExport.busy;
  element('bookmark-export-note').textContent = library.bookmarkExport?.detail ?? '';
  renderEntries('bookmark-list', library.bookmarks.filter(b => bookmarkFolder === -1 || (b.folderId ?? 0) === bookmarkFolder), 'bookmark', library.folders);"""),
    ('src/ui/browser.ts', "element('bookmark-import-choose').addEventListener('click',", """element('bookmark-folder-filter').addEventListener('change', () => {
  bookmarkFolder = Number(element<HTMLSelectElement>('bookmark-folder-filter').value); if (current) renderLibrary(current);
});
element('bookmark-folder-create').addEventListener('click', () => { void command({ action: 'bookmark-folder-create', name: element<HTMLInputElement>('bookmark-folder-name').value }); });
element('bookmark-folder-rename').addEventListener('click', () => { if (bookmarkFolder > 0) void command({ action: 'bookmark-folder-rename', id: bookmarkFolder, name: element<HTMLInputElement>('bookmark-folder-name').value }); });
element('bookmark-folder-remove').addEventListener('click', () => { if (bookmarkFolder > 0) void command({ action: 'bookmark-folder-remove', id: bookmarkFolder }); });
element('bookmark-export').addEventListener('click', () => { void command({ action: 'bookmark-export' }); });
element('bookmark-import-choose').addEventListener('click',"""),
])
