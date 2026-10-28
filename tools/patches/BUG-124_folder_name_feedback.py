"""BUG-124: bookmark folder name refusals explain themselves in the Bookmarks panel.

A duplicate, empty or too-long folder name surfaced only as the transient generic
"Browser command failed.", the name field accepted 160 characters against an
80-character rule, and the field kept its text after a successful create.
"""
from patchlib import apply

SHELL = 'src/main/browser-shell.ts'

OLD_DISPATCH = """        if (command.action === 'bookmark-folder-create') store.createFolder(command.name);
        else if (command.action === 'bookmark-folder-rename') store.renameFolder(command.id, command.name);
"""

NEW_DISPATCH = """        if (command.action === 'bookmark-folder-create' || command.action === 'bookmark-folder-rename') {
          // BUG-124: a refused name is the owner's typing, not a bad command; explain it in the panel.
          try {
            if (command.action === 'bookmark-folder-create') store.createFolder(command.name);
            else store.renameFolder(command.id, command.name);
            this.folderNotice = '';
          } catch (error: unknown) {
            this.folderNotice = `${error instanceof Error ? error.message : 'The folder name was refused'}. Nothing was changed.`;
          }
        }
"""

apply('BUG-124_folder_name_feedback', [
    (SHELL, "  private historyQuery = '';\n",
     "  private historyQuery = '';\n  /** Why the last folder create/rename was refused; '' after success or reopening Bookmarks. */\n  private folderNotice = '';\n"),
    (SHELL, "      case 'bookmarks-panel': this.setPanel(command.open, 'bookmarks'); break;",
     "      case 'bookmarks-panel': this.folderNotice = ''; this.setPanel(command.open, 'bookmarks'); break;"),
    (SHELL, OLD_DISPATCH, NEW_DISPATCH),
    (SHELL, "folders: [], bookmarkExport: null, history: [],",
     "folders: [], bookmarkExport: null, folderNotice: '', history: [],"),
    (SHELL, "      bookmarkExport: this.bookmarkExporter?.state() ?? null,\n",
     "      bookmarkExport: this.bookmarkExporter?.state() ?? null,\n      folderNotice: this.folderNotice,\n"),
    ('src/shared/browser.ts', "  bookmarkExport: { busy: boolean; detail: string } | null;\n",
     "  bookmarkExport: { busy: boolean; detail: string } | null;\n  /** Why the last folder create/rename in this window was refused; '' otherwise. */\n  folderNotice: string;\n"),
    ('src/ui/browser.ts', "  element('bookmark-export-note').textContent = library.bookmarkExport?.detail ?? '';\n",
     "  element('bookmark-export-note').textContent = library.bookmarkExport?.detail ?? '';\n  element('bookmark-folder-note').textContent = library.folderNotice;\n"),
    ('src/ui/browser.ts',
     "element('bookmark-folder-create').addEventListener('click', () => { void command({ action: 'bookmark-folder-create', name: element<HTMLInputElement>('bookmark-folder-name').value }); });\n"
     "element('bookmark-folder-rename').addEventListener('click', () => { if (bookmarkFolder > 0) void command({ action: 'bookmark-folder-rename', id: bookmarkFolder, name: element<HTMLInputElement>('bookmark-folder-name').value }); });\n",
     "/** A refused name stays for correction; the field clears only when the folders actually changed. */\n"
     "async function folderCommand(payload: BrowserCommand): Promise<void> {\n"
     "  const before = JSON.stringify(current?.library.folders ?? []);\n"
     "  await command(payload);\n"
     "  if (current && !current.library.folderNotice && JSON.stringify(current.library.folders) !== before) element<HTMLInputElement>('bookmark-folder-name').value = '';\n"
     "}\n"
     "element('bookmark-folder-create').addEventListener('click', () => { void folderCommand({ action: 'bookmark-folder-create', name: element<HTMLInputElement>('bookmark-folder-name').value }); });\n"
     "element('bookmark-folder-rename').addEventListener('click', () => { if (bookmarkFolder > 0) void folderCommand({ action: 'bookmark-folder-rename', id: bookmarkFolder, name: element<HTMLInputElement>('bookmark-folder-name').value }); });\n"),
    ('src/ui/index.html', '<input id="bookmark-folder-name" maxlength="160" autocomplete="off" placeholder="Folder name">',
     '<input id="bookmark-folder-name" maxlength="80" autocomplete="off" placeholder="Folder name">'),
    ('src/ui/index.html',
     '<button id="bookmark-folder-remove" type="button">Delete folder (keeps bookmarks)</button></div>\n',
     '<button id="bookmark-folder-remove" type="button">Delete folder (keeps bookmarks)</button></div>\n'
     '    <p id="bookmark-folder-note" role="status" aria-live="polite" class="muted"></p>\n'),
    ('test/bookmark-folders/run.ts',
     "    pass('folder filter and rename preserve membership after reopening the store');\n",
     "    pass('folder filter and rename preserve membership after reopening the store');\n"
     "\n"
     "    const ui = shell.ui.webContents;\n"
     "    const note = (): Promise<string> => js<string>(ui, \"document.getElementById('bookmark-folder-note').textContent\");\n"
     "    const nameField = (): Promise<string> => js<string>(ui, \"document.getElementById('bookmark-folder-name').value\");\n"
     "    assert.equal(await js(ui, \"document.getElementById('bookmark-folder-name').maxLength\"), 80);\n"
     "    await js(ui, \"document.getElementById('bookmark-folder-name').value='renamed & SAFE'\"); await click('bookmark-folder-create');\n"
     "    await wait(async () => (await note()).includes('A folder already has this name'));\n"
     "    assert.equal(library.bookmarks.listFolders().length, 1); assert.equal(await nameField(), 'renamed & SAFE', 'a refused name stays for correction');\n"
     "    await js(ui, \"document.getElementById('bookmark-folder-name').value='   '\"); await click('bookmark-folder-rename');\n"
     "    await wait(async () => (await note()).includes('1 to 80 characters'));\n"
     "    assert.equal(library.bookmarks.listFolders()[0]!.name, 'Renamed & safe');\n"
     "    await js(ui, \"document.getElementById('bookmark-folder-name').value='Second'\"); await click('bookmark-folder-create');\n"
     "    await wait(async () => library.bookmarks.listFolders().length === 2 && await note() === '' && await nameField() === '');\n"
     "    await command({ action: 'bookmark-folder-remove', id: library.bookmarks.listFolders().find(f => f.name === 'Second')!.id });\n"
     "    await wait(() => library.bookmarks.listFolders().length === 1);\n"
     "    pass('BUG-124: refused folder names explain why in the panel and stay for correction; success clears both');\n"),
])
