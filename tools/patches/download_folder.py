"""Owner-requested default download folder, with native selection and schema-6 persistence."""
from patchlib import apply

apply('download folder', [
    ('src/main/downloads.ts', "import { errorCode } from './json-file';", "import { errorCode } from './json-file';\nimport { chosenDownloadFolder, isDownloadFolderPath } from './download-folder';"),
    ('src/main/downloads.ts', '  owner: number; state: DownloadState; url: string; item?: DownloadItem;',
     '  owner: number; state: DownloadState; url: string; folder: string; item?: DownloadItem;'),
    ('src/main/downloads.ts', "  readonly folder = path.join(app.getPath('downloads'), 'VOID HORIZON');", "  readonly defaultFolder = path.join(app.getPath('downloads'), 'VOID HORIZON');\n  private customFolder: string | null = null;\n  private folderChoice: { owner: number } | undefined;\n  private folderNotice = '';\n  get folder(): string { return this.customFolder ?? this.defaultFolder; }"),
    ('src/main/downloads.ts', "const entry: Entry = { owner: ownerId, url: kind === 'web' ? url : '', state:", "const entry: Entry = { owner: ownerId, folder: this.folder, url: kind === 'web' ? url : '', state:"),
    ('src/main/downloads.ts', "        if (this.ask) {\n          // As in Chromium", "        if (this.customFolder !== null) entry.folder = chosenDownloadFolder(entry.folder);\n        if (this.ask) {\n          // As in Chromium"),
    ('src/main/downloads.ts', "reserveDownload(this.folder, `Unconfirmed ${entry.state.id}.vhpart`)", "reserveDownload(entry.folder, `Unconfirmed ${entry.state.id}.vhpart`)"),
    ('src/main/downloads.ts', 'reserveDownload(this.folder, entry.state.name)', 'reserveDownload(entry.folder, entry.state.name)'),
    ('src/main/downloads.ts', '    this.lastFolder = undefined; this.ask = false;', '    this.lastFolder = undefined; this.ask = false; this.customFolder = null; this.folderChoice = undefined; this.folderNotice = \'\';'),
    ('src/main/downloads.ts', '  register(owner: number, handlers: Owner): () => void {', '''  /** Restore a validated saved path before the first transfer; unavailable drives stay explicit. */
  setFolder(folder: string | null): void {
    if (folder !== null && !isDownloadFolderPath(folder)) throw new Error('Invalid download folder');
    this.customFolder = folder; this.lastFolder = undefined;
    this.notifyOwners();
  }

  folderState(owner: number): { custom: boolean; busy: boolean; notice: string } {
    return { custom: this.customFolder !== null, busy: this.folderChoice !== undefined || this.dialogs.has(owner), notice: this.folderNotice };
  }

  /** Paths only come from an owner-bound native dialog, never the renderer. */
  chooseFolder(ownerId: number, save: (folder: string | null) => void): void {
    const owner = this.folderOwner(ownerId);
    const choice = { owner: ownerId }; this.folderChoice = choice;
    this.folderNotice = 'Choose the default folder for new downloads.'; this.notifyOwners();
    void (async () => {
      try {
        const result = await dialog.showOpenDialog(owner.window, {
          title: 'Choose default download folder', buttonLabel: 'Use this folder', defaultPath: this.folder,
          properties: this.kind === 'private' ? ['openDirectory', 'dontAddToRecent'] : ['openDirectory'],
        });
        if (this.folderChoice !== choice || owner.window.isDestroyed()) return;
        if (result.canceled) { this.folderNotice = 'Folder selection cancelled. The default folder is unchanged.'; return; }
        if (result.filePaths.length !== 1) throw new Error('Choose one download folder.');
        const folder = chosenDownloadFolder(result.filePaths[0]!);
        this.setFolder(folder); save(folder);
        this.folderNotice = 'Default folder changed for new downloads. Existing files and transfers keep their destinations.';
      } catch (error: unknown) {
        if (this.folderChoice === choice && !owner.window.isDestroyed())
          this.folderNotice = `${error instanceof Error ? error.message : 'The folder picker could not open.'} The default folder is unchanged.`;
      } finally {
        if (this.folderChoice === choice) {
          this.folderChoice = undefined; this.notifyOwners(); this.pump(ownerId);
        }
      }
    })();
  }

  resetFolder(ownerId: number): void {
    this.folderOwner(ownerId); this.setFolder(null);
    this.folderNotice = 'Default folder reset for new downloads. Existing files and transfers keep their destinations.';
    this.notifyOwners();
  }

  private folderOwner(ownerId: number): Owner {
    const owner = this.owners.get(ownerId);
    if (!owner || owner.window.isDestroyed()) throw new Error('Download window is closed');
    if (this.folderChoice !== undefined || this.dialogs.has(ownerId)) throw new Error('Finish the open download dialog first');
    return owner;
  }

  private notifyOwners(): void { for (const owner of this.owners.values()) owner.changed(); }

  register(owner: number, handlers: Owner): () => void {'''),
    ('src/main/downloads.ts', '      this.owners.delete(owner); this.dialogs.delete(owner);', '''      this.owners.delete(owner); this.dialogs.delete(owner);
      if (this.folderChoice?.owner === owner) { this.folderChoice = undefined; this.folderNotice = ''; this.notifyOwners(); }'''),
    ('src/main/downloads.ts', 'if (!owner || this.dialogs.has(ownerId) || owner.window.isDestroyed()) return;', 'if (!owner || this.dialogs.has(ownerId) || this.folderChoice?.owner === ownerId || owner.window.isDestroyed()) return;'),
    ('src/main/downloads.ts', 'path.join(this.lastFolder ?? this.folder, name)', 'path.join(this.lastFolder ?? entry.folder, name)'),
    ('src/main/downloads.ts', "folder: this.folder, name: entry.state.name, replace: false, note:", "folder: entry.folder, name: entry.state.name, replace: false, note:"),
    ('src/main/downloads.ts', 'placeDownload(entry.staging!, this.folder, entry.state.name, false)', 'placeDownload(entry.staging!, entry.folder, entry.state.name, false)'),
    ('src/main/preferences.ts', "import { siteOf } from './shield/site';", "import { siteOf } from './shield/site';\nimport { isDownloadFolderPath } from './download-folder';"),
    ('src/main/preferences.ts', 'export const PREFERENCES_SCHEMA = 5;', 'export const PREFERENCES_SCHEMA = 6;'),
    ('src/main/preferences.ts', 'export const MAX_PREFERENCES_BYTES = 256 * 1024;', '// Enough for 1000 maximum-length site keys plus a Unicode folder and JSON overhead.\nexport const MAX_PREFERENCES_BYTES = 512 * 1024;'),
    ('src/main/preferences.ts', "const KEYS = [...KEYS_V4, 'blockThirdPartyCookies'];", "const KEYS_V5 = [...KEYS_V4, 'blockThirdPartyCookies'];\nconst KEYS = [...KEYS_V5, 'downloadFolder'];"),
    ('src/main/preferences.ts', '  readonly blockThirdPartyCookies: boolean;\n}', '  readonly blockThirdPartyCookies: boolean;\n  /** Native-selected default folder; null uses Windows Downloads/VOID HORIZON (schema 6). */\n  readonly downloadFolder: string | null;\n}'),
    ('src/main/preferences.ts', "freeze('duckduckgo', 'balanced', [], false, false, [], false)", "freeze('duckduckgo', 'balanced', [], false, false, [], false, null)"),
    ('src/main/preferences.ts', 'disabledLists: readonly string[], blockThirdPartyCookies: boolean): Preferences', 'disabledLists: readonly string[], blockThirdPartyCookies: boolean, downloadFolder: string | null): Preferences'),
    ('src/main/preferences.ts', 'disabledLists: Object.freeze([...disabledLists]), blockThirdPartyCookies });', 'disabledLists: Object.freeze([...disabledLists]), blockThirdPartyCookies, downloadFolder });'),
    ('src/main/preferences.ts', "record['schema'] === 4 ? KEYS_V4 : KEYS", "record['schema'] === 4 ? KEYS_V4 : record['schema'] === 5 ? KEYS_V5 : KEYS"),
    ('src/main/preferences.ts', '''  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true, auto === true, [...lists].sort(), cookies === true), problems };''', '''  const folder = (record['schema'] as number) < 6 ? null : record['downloadFolder'];
  if (folder !== null && !isDownloadFolderPath(folder)) problems.push('default download folder reset to Windows Downloads/VOID HORIZON');
  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true, auto === true, [...lists].sort(), cookies === true, isDownloadFolderPath(folder) ? folder : null), problems };'''),
    ('src/main/preferences.ts', "    if (typeof next.blockThirdPartyCookies !== 'boolean') throw new Error('Invalid third-party cookie choice');", "    if (typeof next.blockThirdPartyCookies !== 'boolean') throw new Error('Invalid third-party cookie choice');\n    if (next.downloadFolder !== null && !isDownloadFolderPath(next.downloadFolder)) throw new Error('Invalid download folder');"),
    ('src/main/preferences.ts', '[...new Set(next.disabledLists)].sort(), next.blockThirdPartyCookies);', '[...new Set(next.disabledLists)].sort(), next.blockThirdPartyCookies, next.downloadFolder);'),
    ('src/main/preferences.ts', 'disabledLists: this.current.disabledLists, blockThirdPartyCookies: this.current.blockThirdPartyCookies },', 'disabledLists: this.current.disabledLists, blockThirdPartyCookies: this.current.blockThirdPartyCookies, downloadFolder: this.current.downloadFolder },'),
    ('src/main/preferences.ts', 'this.onDiskValid ? path.join(this.directory, PREFERENCES_BACKUP) : undefined);', 'this.onDiskValid ? path.join(this.directory, PREFERENCES_BACKUP) : undefined, MAX_PREFERENCES_BYTES);'),
    ('src/main/preferences.ts', ' * - Schema 5 adds opt-in', ' * - Schema 6 adds the default download folder; older files keep the Windows default.\n * - Schema 5 adds opt-in'),
    ('src/main/main.ts', '  profile.downloads.setAskWhereToSave(preferences.values.askDownloadDestination);', '  profile.downloads.setAskWhereToSave(preferences.values.askDownloadDestination);\n  profile.downloads.setFolder(preferences.values.downloadFolder);'),
    ('src/shared/browser.ts', "  | { action: 'inspector-clear' }", "  | { action: 'inspector-clear' | 'download-folder-choose' | 'download-folder-reset' }"),
    ('src/shared/browser.ts', '  downloadAsk: boolean;', '  downloadAsk: boolean;\n  downloadFolderState: { custom: boolean; busy: boolean; notice: string };'),
    ('src/shared/browser.ts', "    case 'inspector-clear':\n      if (keys === 'action') return { action: 'inspector-clear' };", "    case 'inspector-clear': case 'download-folder-choose': case 'download-folder-reset':\n      if (keys === 'action') return { action: record['action'] };"),
    ('src/main/browser-shell.ts', '      downloadAsk: this.profile.downloads.askWhereToSave,', '      downloadAsk: this.profile.downloads.askWhereToSave,\n      downloadFolderState: this.profile.downloads.folderState(this.downloadOwner),'),
    ('src/main/browser-shell.ts', "      case 'download-ask':\n        // Applies", '''      case 'download-folder-choose': case 'download-folder-reset':
        if (this.openPanel() !== 'downloads' || this.closing || this.window.isDestroyed()) throw new Error('Open Downloads first');
        if (command.action === 'download-folder-choose')
          this.profile.downloads.chooseFolder(this.downloadOwner, (downloadFolder) => { this.preferences?.update({ downloadFolder }); });
        else { this.profile.downloads.resetFolder(this.downloadOwner); this.preferences?.update({ downloadFolder: null }); }
        break;
      case 'download-ask':
        // Applies'''),
    ('src/ui/index.html', '    <p id="download-folder" class="muted"></p>', '''    <p id="download-folder" class="muted"></p>
    <div class="panel-row"><button id="download-folder-change" type="button">Change folder…</button><button id="download-folder-reset" type="button">Reset to default</button></div>
    <p id="download-folder-note" class="muted" role="status"></p>'''),
    ('src/ui/browser.ts', "element('downloads-close').addEventListener('click', () => { void command({ action: 'downloads-panel', open: false }); });", "element('downloads-close').addEventListener('click', () => { void command({ action: 'downloads-panel', open: false }); });\nelement('download-folder-change').addEventListener('click', () => { void command({ action: 'download-folder-choose' }); });\nelement('download-folder-reset').addEventListener('click', () => { void command({ action: 'download-folder-reset' }); });"),
    ('src/ui/browser.ts', "  element('download-folder').textContent = `${state.downloadAsk ? 'Default folder' : 'Saved to'}: ${state.downloadFolder}`;", '''  element('download-folder').textContent = `Default folder: ${state.downloadFolder}`;
  element<HTMLButtonElement>('download-folder-change').disabled = state.downloadFolderState.busy;
  element<HTMLButtonElement>('download-folder-reset').disabled = state.downloadFolderState.busy || !state.downloadFolderState.custom;
  element('download-folder-note').textContent = [state.downloadFolderState.notice,
    state.profile === 'private' ? 'Folder choices last for this private window only; saved files remain.'
      : state.preferences.saved ? 'Folder choice is saved for this profile.' : 'Folder choice applies for this run; not saved.',
    state.preferences.notice].filter(Boolean).join(' ');'''),
])
