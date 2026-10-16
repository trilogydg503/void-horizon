"""Document viewer slice 1: shell integration, tab state and trusted toolbar commands.

- BrowserShell claims viewable downloads offered by DownloadManager: one grant opens one
  view, in the initiating tab when it shows nothing else, otherwise a new tab.
- TabState.viewer describes the document; commands viewer-download / viewer-open /
  viewer-print are owner-bound like every other tab command.
- Download copies the cached file (never a second request) and honours "Ask where to save";
  Open in app saves that copy first and only then asks Windows to open it.
"""
import sys
from patchlib import ROOT, apply

shell = (ROOT / 'src/main/browser-shell.ts').read_text(encoding='utf-8')
if 'private openViewer(item: DownloadItem' in shell and 'viewerSave: (item, contents) => this.viewerSave(item, contents)' in shell \
        and 'viewer: ViewerTabState | null;' in (ROOT / 'src/shared/browser.ts').read_text(encoding='utf-8'):
    print('viewer shell, state and commands: 0 changes, present and extended by viewer-08_pdf.py')
    sys.exit(0)

SHELL_METHODS ='''  /** A validated viewable download. One grant opens one view; its bytes go to the profile's viewer cache. */
  private openViewer(item: DownloadItem, contents: WebContents): boolean {
    const initiator = this.tabs.all.find((tab) => tab.contents === contents);
    if (!initiator || this.closing || this.window.isDestroyed()) return false;
    const name = safeDownloadName(item.getFilename());
    const choice = viewerChoice(name, item.getMimeType(), item.getTotalBytes());
    const url = item.getURL();
    if (!choice || this.profile.viewer.size >= MAX_VIEWER_DOCUMENTS || !this.tabs.consumeViewerGrant(initiator, item.getURLChain()[0] ?? url)) return false;
    const page = downloadKind(url) === 'page';
    let document: ViewerDocument | undefined;
    try {
      document = this.profile.viewer.claim(item, { choice, name, source: page ? pageSource(url) : downloadSource(url), sourceUrl: page ? '' : url }, () => this.schedulePublish());
    } catch { return false; }
    if (!document) return false;
    // A tab whose navigation became this download shows the document; otherwise open a new tab.
    const target = isBlankTab(initiator) ? initiator : this.tabs.createTab(this.profile, { activate: false });
    this.viewerTabs.set(target.id, document.token);
    this.messages.delete(target.id);
    this.tabs.activate(target.id);
    void target.contents.loadURL(viewerUrl(document.token)).catch(() => undefined);
    this.publish();
    return true;
  }

  /** The document shown in `tab`: its own viewer URL, or the blank page before that first commit. */
  private viewerDocument(tab: Tab): ViewerDocument | undefined {
    const document = this.profile.viewer.find(this.viewerTabs.get(tab.id));
    if (!document || tab.contents.isDestroyed()) return undefined;
    const url = tab.contents.getURL();
    return viewerToken(url) === document.token || url === '' || url === 'about:blank' ? document : undefined;
  }

  private viewerState(tab: Tab): ViewerTabState | null {
    const document = this.viewerDocument(tab);
    return document ? {
      name: document.name, format: document.choice.format, unsupported: document.choice.kind === 'unsupported',
      source: document.source, status: document.status, received: document.received, total: document.total,
    } : null;
  }

  /** Download copies the cached file (never a second request); Open in app saves that copy, then opens it. */
  private async saveViewerCopy(tab: Tab, document: ViewerDocument, open: boolean): Promise<void> {
    if (this.viewerSaving) throw new Error('Finish the open save first');
    this.viewerSaving = true;
    try {
      const downloads = this.profile.downloads;
      let saved: { path: string };
      if (downloads.askWhereToSave && !open) {
        const result = await dialog.showSaveDialog(this.window, {
          title: 'Save document', buttonLabel: 'Save', defaultPath: path.join(downloads.folder, document.name),
          properties: this.profile.kind === 'private' ? ['showOverwriteConfirmation', 'dontAddToRecent'] : ['showOverwriteConfirmation'],
        });
        if (this.window.isDestroyed() || !this.tabs.has(tab.id)) return;
        if (result.canceled || !result.filePath) { this.messages.set(tab.id, 'Save cancelled. Nothing was saved.'); return; }
        const chosen = chosenDestination(result.filePath);
        // Windows asked before replacing; that consent never follows a changed (sanitized) name.
        saved = copyDownload(document.file, chosen.folder, chosen.name, !chosen.renamed && destinationKind(chosen.folder, chosen.name) === 'file');
      } else {
        const folder = downloads.folderState(this.downloadOwner).custom ? chosenDownloadFolder(downloads.folder) : downloads.folder;
        fs.mkdirSync(folder, { recursive: true });
        saved = copyDownload(document.file, folder, document.name, false);
      }
      const marking = ensureInternetZone(saved.path) ? '' : " Windows could not keep its downloaded-from-the-Internet marking on that drive.";
      if (!open) { this.messages.set(tab.id, `Saved a copy to ${saved.path}.${marking}`); return; }
      const failure = await shell.openPath(saved.path);
      if (this.tabs.has(tab.id)) this.messages.set(tab.id, failure
        ? `Saved a copy to ${saved.path}, but Windows could not open it: ${failure}${marking}`
        : `Saved a copy to ${saved.path} and asked Windows to open it.${marking}`);
    } catch (error: unknown) {
      if (this.tabs.has(tab.id)) this.messages.set(tab.id, `${error instanceof Error ? error.message : 'Save failed.'} The document stays open; nothing else changed.`);
    } finally { this.viewerSaving = false; }
  }

  private layoutUi(): void {
'''

COMMANDS = '''      case 'viewer-download': case 'viewer-open': case 'viewer-print': {
        const target = this.tabs.all.find((item) => item.id === command.id);
        const document = target ? this.viewerDocument(target) : undefined;
        if (!target || !document) throw new Error('No document is open in this tab');
        if (document.status !== 'ready') throw new Error('The document has not been received yet');
        if (command.action === 'viewer-print') target.contents.print({ silent: false, printBackground: true });
        else await this.saveViewerCopy(target, document, command.action === 'viewer-open');
        break;
      }
      case 'download-ask':
'''

apply('viewer shell, state and commands', [
    ('src/shared/browser.ts',
     "'history-open' | 'history-remove'; id: number }",
     "'history-open' | 'history-remove' | 'viewer-download' | 'viewer-open' | 'viewer-print'; id: number }"),
    ('src/shared/browser.ts',
     "    case 'bookmark-toggle': case 'bookmark-open': case 'bookmark-remove': case 'history-open': case 'history-remove':\n",
     "    case 'bookmark-toggle': case 'bookmark-open': case 'bookmark-remove': case 'history-open': case 'history-remove':\n"
     "    case 'viewer-download': case 'viewer-open': case 'viewer-print':\n"),
    ('src/shared/browser.ts',
     "export interface TabState {\n",
     "/** A downloaded document shown from the local viewer cache (never fetched twice). */\n"
     "export interface ViewerTabState {\n"
     "  name: string; format: string; unsupported: boolean;\n"
     "  /** Redacted source label: no credentials, query or fragment. */\n"
     "  source: string;\n"
     "  status: 'receiving' | 'ready' | 'failed'; received: number; total: number;\n"
     "}\n"
     "export interface TabState {\n"),
    ('src/shared/browser.ts',
     "  fresh: boolean;\n",
     "  fresh: boolean;\n"
     "  /** Document viewer state; null for ordinary pages. */\n"
     "  viewer: ViewerTabState | null;\n"),
    ('src/main/browser-shell.ts',
     "import path from 'node:path';\nimport { BaseWindow, WebContentsView, session, type Input } from 'electron';\n",
     "import fs from 'node:fs';\n"
     "import path from 'node:path';\n"
     "import { BaseWindow, WebContentsView, dialog, session, shell, type DownloadItem, type Input, type WebContents } from 'electron';\n"),
    ('src/main/browser-shell.ts',
     "type SearchProvider, type ShieldStatus } from '../shared/browser';\n",
     "type SearchProvider, type ShieldStatus, type ViewerTabState } from '../shared/browser';\n"),
    ('src/main/browser-shell.ts',
     "import { isFreshTab, TabManager, WEBSITE_WEB_PREFERENCES } from './tabs';\n",
     "import { isBlankTab, isFreshTab, TabManager, WEBSITE_WEB_PREFERENCES, type Tab } from './tabs';\n"
     "import { chosenDestination, copyDownload, destinationKind, downloadKind, downloadSource, pageSource, safeDownloadName } from './download-path';\n"
     "import { chosenDownloadFolder } from './download-folder';\n"
     "import { ensureInternetZone, MAX_VIEWER_DOCUMENTS, viewerToken, viewerUrl, type ViewerDocument } from './document-viewer';\n"
     "import { viewerChoice } from './viewer-format';\n"),
    ('src/main/browser-shell.ts',
     "  private readonly downloadOwner: number;\n",
     "  private readonly downloadOwner: number;\n"
     "  /** This window's tabs showing a document view → viewer token. */\n"
     "  private readonly viewerTabs = new Map<number, string>();\n"
     "  private viewerSaving = false;\n"),
    ('src/main/browser-shell.ts',
     "{ owns: (id) => this.tabs.has(id), changed: () => this.schedulePublish(), window: this.window });\n",
     "{ owns: (id) => this.tabs.has(id), changed: () => this.schedulePublish(), window: this.window,\n"
     "      viewer: (item, contents) => this.openViewer(item, contents) });\n"),
    ('src/main/browser-shell.ts',
     "      this.unregister(); this.unregisterDownloads();",
     "      for (const token of this.viewerTabs.values()) this.profile.viewer.remove(token);\n"
     "      this.viewerTabs.clear();\n"
     "      this.unregister(); this.unregisterDownloads();"),
    ('src/main/browser-shell.ts',
     "deferred: tab.restorePending, fresh: isFreshTab(tab),\n",
     "deferred: tab.restorePending, fresh: isFreshTab(tab), viewer: this.viewerState(tab),\n"),
    ('src/main/browser-shell.ts', "      case 'download-ask':\n", COMMANDS),
    ('src/main/browser-shell.ts',
     "    for (const id of this.blocked.keys()) if (!this.tabs.has(id)) this.blocked.delete(id);\n",
     "    for (const id of this.blocked.keys()) if (!this.tabs.has(id)) this.blocked.delete(id);\n"
     "    // A closed tab's document is deleted from the cache with it.\n"
     "    for (const [id, token] of this.viewerTabs) if (!this.tabs.has(id)) { this.viewerTabs.delete(id); this.profile.viewer.remove(token); }\n"),
    ('src/main/browser-shell.ts',
     "    this.savedSession.update(all.map((tab) => ({\n"
     "      url: (tab.restore?.url ?? tab.contents.getURL()) || 'about:blank',\n"
     "      title: tab.restore?.title ?? tab.contents.getTitle(),\n"
     "    })), ",
     "    this.savedSession.update(all.map((tab) => {\n"
     "      // A document view returns as its web source, fetched again only if the owner opens it.\n"
     "      const document = this.viewerDocument(tab);\n"
     "      return document ? { url: document.sourceUrl || 'about:blank', title: document.name } : {\n"
     "        url: (tab.restore?.url ?? tab.contents.getURL()) || 'about:blank',\n"
     "        title: tab.restore?.title ?? tab.contents.getTitle(),\n"
     "      };\n"
     "    }), "),
    ('src/main/browser-shell.ts', "  private layoutUi(): void {\n", SHELL_METHODS),
])
