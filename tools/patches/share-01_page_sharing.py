"""Page sharing slice (docs/PLAN-SITE-SHARING.md; owner scope: share the current page's link).

- Share button beside the bookmark star opens a trusted panel: Copy link, Copy clean link
  (shown with the exact result only when it differs), Copy title and link, Email link, and a
  locally generated QR code. Private windows say the link leaves the private window.
- The address always comes from main (the tab's committed URL, a document's web source or a
  saved tab's URL), never from the UI. Only http(s) without credentials can be shared.
- Clipboard writes happen in main after an explicit command. The only value given to Windows
  is a `mailto:` built by `mailtoLink`.
"""
from patchlib import apply

SHARE_STATE = '''/** Share panel: what the active tab would share. Filled only while the panel is open. */
export interface ShareState {
  open: boolean;
  /** False when the active tab has no web address (new tab, about:blank, page-generated file). */
  available: boolean;
  title: string; url: string;
  /** The same page without tracking parts; null when nothing would change. */
  cleanUrl: string | null;
  /** Locally generated QR code: an SVG path of dark modules in a `size` × `size` square. */
  qr: { size: number; path: string } | null;
  privateWindow: boolean;
  notice: string;
}
export interface BrowserState {
'''

SHELL_METHODS = '''  /** What the tab shares: its web address (or a document's web source, or a saved tab's URL). */
  private shareTarget(tab: Tab | undefined): { url: string; title: string } | undefined {
    if (!tab || tab.contents.isDestroyed()) return undefined;
    const document = this.viewerDocument(tab);
    const url = shareableUrl(document ? document.sourceUrl : tab.restore?.url ?? tab.contents.getURL());
    return url ? { url, title: shareTitle(document?.name ?? tab.restore?.title ?? tab.contents.getTitle()) } : undefined;
  }

  private shareState(panel: PanelKind | undefined): ShareState {
    const target = panel === 'share' ? this.shareTarget(this.tabs.active) : undefined;
    if (target && this.shareQr?.url !== target.url) this.shareQr = { url: target.url, qr: qrPath(target.url) ?? null };
    return {
      open: panel === 'share', available: target !== undefined, title: target?.title ?? '', url: target?.url ?? '',
      cleanUrl: target ? cleanShareUrl(target.url) ?? null : null, qr: target ? this.shareQr?.qr ?? null : null,
      privateWindow: this.profile.kind === 'private', notice: panel === 'share' ? this.shareNotice : '',
    };
  }

  /** Explicit Copy / Email from the trusted panel; the address is recomputed here, never taken from the UI. */
  private async share(id: number, variant: 'link' | 'clean' | 'title' | 'email'): Promise<void> {
    const tab = this.tabs.all.find((item) => item.id === id);
    if (!tab) throw new Error('Tab does not belong to this window');
    if (tab !== this.tabs.active || this.openPanel() !== 'share') throw new Error('Open Share for the active tab first');
    const target = this.shareTarget(tab);
    if (!target) throw new Error('This tab has no web address to share');
    if (variant === 'email') {
      // The single reviewed exception (pinned by hook-ownership.test.ts): a trusted-UI click, and
      // mailtoLink only ever yields `mailto:` with an encoded title and an http(s) address.
      // eslint-disable-next-line no-restricted-properties
      await shell.openExternal(mailtoLink(target.title, target.url));
      this.shareNotice = 'Opened your email app with the link. Nothing was sent by VOID HORIZON.';
      return;
    }
    const clean = variant === 'clean' ? cleanShareUrl(target.url) : undefined;
    if (variant === 'clean' && !clean) throw new Error('This link has no tracking parts to remove');
    const text = variant === 'title' ? `${target.title ? `${target.title}\\n` : ''}${target.url}` : clean ?? target.url;
    await clipboard.writeText(text);
    this.shareNotice = variant === 'clean' ? 'Clean link copied.' : variant === 'title' ? 'Title and link copied.' : 'Link copied.';
  }

  private layoutUi(): void {
'''

UI_RENDER = '''let shareTab: number | null = null;
function renderShare(state: BrowserState): void {
  const share = state.share;
  element('share-panel').hidden = !share.open;
  element('share').setAttribute('aria-expanded', String(share.open));
  element<HTMLButtonElement>('share').disabled = !state.tabs.some((tab) => tab.id === state.activeId);
  if (!share.open) { shareTab = null; return; }
  const changed = shareTab !== state.activeId; shareTab = state.activeId;
  element('share-page-title').textContent = share.available ? share.title || 'Untitled page' : 'Nothing to share';
  element('share-url').textContent = share.available ? share.url : 'This tab has no web address. Open a website to share its link.';
  element('share-clean').hidden = !share.cleanUrl;
  element('share-clean-url').textContent = share.cleanUrl ?? '';
  element('share-clean-url').hidden = !share.cleanUrl;
  for (const id of ['share-copy', 'share-copy-title', 'share-email']) element<HTMLButtonElement>(id).disabled = !share.available;
  element('share-private').hidden = !share.privateWindow;
  element('share-notice').textContent = share.notice;
  const svg = element('share-qr');
  if (changed || svg.dataset['path'] !== (share.qr?.path ?? '')) {
    svg.replaceChildren();
    svg.dataset['path'] = share.qr?.path ?? '';
    if (share.qr) {
      svg.setAttribute('viewBox', `0 0 ${share.qr.size} ${share.qr.size}`);
      const ns = 'http://www.w3.org/2000/svg';
      const background = document.createElementNS(ns, 'rect');
      background.setAttribute('width', String(share.qr.size)); background.setAttribute('height', String(share.qr.size)); background.setAttribute('fill', '#ffffff');
      const modules = document.createElementNS(ns, 'path');
      modules.setAttribute('d', share.qr.path); modules.setAttribute('fill', '#000000');
      svg.append(background, modules);
    }
  }
  svg.toggleAttribute('hidden', !share.qr);
  element('share-qr-note').textContent = !share.available ? '' : share.qr ? 'Scan with a phone camera to open this page.' : 'This link is too long for a QR code.';
}
element('share').addEventListener('click', () => { void command({ action: 'share-panel', open: !current?.share.open }); });
element('share-close').addEventListener('click', () => { void command({ action: 'share-panel', open: false }); });
for (const [button, variant] of [['share-copy', 'link'], ['share-clean', 'clean'], ['share-copy-title', 'title'], ['share-email', 'email']] as const)
  element(button).addEventListener('click', () => { const id = current?.activeId; if (typeof id === 'number') void command({ action: 'share-copy', id, variant }); });

let findTab: number | null = null;
'''

PANEL = '''  <section id="share-panel" role="dialog" aria-labelledby="share-title" tabindex="-1" hidden>
    <div class="panel-row"><h2 id="share-title">Share this page</h2><button id="share-close" type="button" aria-label="Close share">×</button></div>
    <p id="share-page-title" class="share-page-title"></p>
    <p id="share-url" class="share-url muted"></p>
    <div class="panel-row"><button id="share-copy" type="button">Copy link</button><button id="share-copy-title" type="button">Copy title and link</button><button id="share-email" type="button" title="Opens your email app with the link; nothing is sent automatically">Email link</button></div>
    <button id="share-clean" type="button" hidden title="Copies the address below: tracking parts removed">Copy clean link</button>
    <p id="share-clean-url" class="share-url muted" hidden></p>
    <svg id="share-qr" role="img" aria-label="QR code for this page's link" hidden></svg>
    <p id="share-qr-note" class="muted"></p>
    <p id="share-private" class="muted" hidden>Private window: the link leaves this window once you share it. Nothing is saved to history.</p>
    <p id="share-notice" role="status" aria-live="polite"></p>
  </section>
  <section id="page-tools-panel" role="dialog"'''

CSS = ("#share-panel{position:fixed;top:132px;right:8px;width:380px;max-width:calc(100vw - 16px);max-height:calc(100vh - 140px);overflow:auto;"
       "background:#0f1a21;border:1px solid #2d4147;border-radius:10px;padding:14px 16px;box-shadow:0 14px 40px rgba(0,0,0,.55);font-size:13px}"
       "#share-panel h2{margin:0;flex:1;color:#6fe3c8;font-size:16px}.share-page-title{font-weight:600;overflow-wrap:anywhere;margin:6px 0}"
       ".share-url{overflow-wrap:anywhere;font-family:Consolas,\"Cascadia Mono\",monospace;font-size:12px;margin:4px 0}"
       "#share-qr{display:block;width:176px;height:176px;margin:10px 0;border-radius:6px}"
       "@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}")

apply('page sharing', [
    ('src/shared/browser.ts',
     "  | { action: 'shield-panel' | 'downloads-panel' | 'bookmarks-panel' | 'history-panel' | 'page-tools-panel'; open: boolean }\n",
     "  | { action: 'shield-panel' | 'downloads-panel' | 'bookmarks-panel' | 'history-panel' | 'page-tools-panel' | 'share-panel'; open: boolean }\n"
     "  | { action: 'share-copy'; id: number; variant: 'link' | 'clean' | 'title' | 'email' }\n"),
    ('src/shared/browser.ts',
     "    case 'shield-panel': case 'downloads-panel': case 'bookmarks-panel': case 'history-panel': case 'page-tools-panel':\n",
     "    case 'share-copy':\n"
     "      if (keys === 'action,id,variant' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0\n"
     "        && (record['variant'] === 'link' || record['variant'] === 'clean' || record['variant'] === 'title' || record['variant'] === 'email'))\n"
     "        return { action: 'share-copy', id: record['id'] as number, variant: record['variant'] };\n"
     "      break;\n"
     "    case 'shield-panel': case 'downloads-panel': case 'bookmarks-panel': case 'history-panel': case 'page-tools-panel': case 'share-panel':\n"),
    ('src/shared/browser.ts', "export interface BrowserState {\n", SHARE_STATE),
    ('src/shared/browser.ts',
     "  pageTools: PageToolsState; pageToolsPanelOpen: boolean;\n",
     "  pageTools: PageToolsState; pageToolsPanelOpen: boolean;\n"
     "  share: ShareState;\n"),
    ('src/main/browser-shell.ts',
     "import { BaseWindow, WebContentsView, dialog, session, shell, type DownloadItem, type Input, type WebContents } from 'electron';\n",
     "import { BaseWindow, WebContentsView, clipboard, dialog, session, shell, type DownloadItem, type Input, type WebContents } from 'electron';\n"),
    ('src/main/browser-shell.ts',
     "type SearchProvider, type ShieldStatus, type ViewerTabState } from '../shared/browser';\n",
     "type SearchProvider, type ShareState, type ShieldStatus, type ViewerTabState } from '../shared/browser';\n"
     "import { cleanShareUrl, mailtoLink, qrPath, shareableUrl, shareTitle } from './page-share';\n"),
    ('src/main/browser-shell.ts',
     "type PanelKind = 'shield' | 'downloads' | 'bookmarks' | 'history' | 'page-tools';\n",
     "type PanelKind = 'shield' | 'downloads' | 'bookmarks' | 'history' | 'page-tools' | 'share';\n"),
    ('src/main/browser-shell.ts',
     "  private viewerSaving = false;\n",
     "  private viewerSaving = false;\n"
     "  private shareNotice = '';\n"
     "  private shareQr: { url: string; qr: { size: number; path: string } | null } | undefined;\n"),
    ('src/main/browser-shell.ts',
     "pageToolsPanelOpen: panel === 'page-tools',\n",
     "pageToolsPanelOpen: panel === 'page-tools',\n"
     "      share: this.shareState(panel),\n"),
    ('src/main/browser-shell.ts',
     "      case 'shield-panel': this.setPanel(command.open); break;\n",
     "      case 'shield-panel': this.setPanel(command.open); break;\n"
     "      case 'share-panel': this.shareNotice = ''; this.setPanel(command.open, 'share'); break;\n"
     "      case 'share-copy': await this.share(command.id, command.variant); break;\n"),
    ('src/main/browser-shell.ts', "  private layoutUi(): void {\n", SHELL_METHODS),
    ('src/ui/index.html',
     'aria-label="Bookmark this page (Ctrl+D)">☆</button>',
     'aria-label="Bookmark this page (Ctrl+D)">☆</button>'
     '<button id="share" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="share-panel" title="Share this page" aria-label="Share this page">⤴</button>'),
    ('src/ui/index.html', '  <section id="page-tools-panel" role="dialog"', PANEL),
    ('src/ui/browser.css', "@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}", CSS),
    ('src/ui/browser.ts',
     "  renderPageTools(state);\n"
     "  const panel = state.panelOpen ? 'shield' : state.downloadsPanelOpen ? 'downloads' : state.bookmarksPanelOpen ? 'bookmarks' : state.historyPanelOpen ? 'history' : state.pageToolsPanelOpen ? 'page-tools' : undefined;\n",
     "  renderPageTools(state);\n"
     "  renderShare(state);\n"
     "  const panel = state.panelOpen ? 'shield' : state.downloadsPanelOpen ? 'downloads' : state.bookmarksPanelOpen ? 'bookmarks' : state.historyPanelOpen ? 'history' : state.pageToolsPanelOpen ? 'page-tools' : state.share.open ? 'share' : undefined;\n"),
    ('src/ui/browser.ts',
     "  if (current?.panelOpen || current?.downloadsPanelOpen || current?.bookmarksPanelOpen || current?.historyPanelOpen) {",
     "  if (current?.panelOpen || current?.downloadsPanelOpen || current?.bookmarksPanelOpen || current?.historyPanelOpen || current?.share.open) {"),
    ('src/ui/browser.ts', "\nlet findTab: number | null = null;\n", "\n" + UI_RENDER),
    ('test/unit/hook-ownership.test.ts',
     "test('Windows apps open only a saved viewer copy, after an explicit command; nothing calls openExternal', () => {\n"
     "  assert.deepEqual(filesMatching(/\\bshell\\s*\\.\\s*openPath\\s*\\(/), ['src/main/browser-shell.ts']);\n"
     "  assert.deepEqual(filesMatching(/\\bopenExternal\\s*\\(/), []);\n"
     "});\n",
     "test('Windows opens only a saved viewer copy or a mailto: link, after an explicit command', () => {\n"
     "  assert.deepEqual(filesMatching(/\\bshell\\s*\\.\\s*openPath\\s*\\(/), ['src/main/browser-shell.ts']);\n"
     "  assert.deepEqual(filesMatching(/\\bopenExternal\\s*\\(/), ['src/main/browser-shell.ts']);\n"
     "  const shellSource = fs.readFileSync(path.join(SRC, 'main/browser-shell.ts'), 'utf8');\n"
     "  assert.deepEqual(shellSource.match(/openExternal\\(.*\\);/g), ['openExternal(mailtoLink(target.title, target.url));']);\n"
     "});\n"
     "\n"
     "test('only the trusted shell writes the clipboard, from main', () => {\n"
     "  assert.deepEqual(filesMatching(/\\bclipboard\\s*\\.\\s*write/), ['src/main/browser-shell.ts']);\n"
     "});\n"),
])
