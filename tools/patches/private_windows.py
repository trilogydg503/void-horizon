"""Private window controls and BUG-031 retirement, exact atomic/idempotent anchors."""
from patchlib import apply

apply('Private windows', [
('src/shared/browser.ts', "action: 'state' | 'new-tab' | 'back'", "action: 'state' | 'new-private-window' | 'new-tab' | 'back'"),
('src/shared/browser.ts', "case 'state': case 'new-tab': case 'back':", "case 'state': case 'new-private-window': case 'new-tab': case 'back':"),
('src/shared/browser.ts', 'export interface BrowserState {\n', "export interface BrowserState {\n  profile: 'normal' | 'private';\n  privateWindowsAvailable: boolean;\n"),
('src/main/browser-shell.ts', 'private readonly savedSession?: SessionStore) {', 'private readonly savedSession?: SessionStore, private readonly windows: { openPrivate?: () => Promise<void> } = {}) {'),
('src/main/browser-shell.ts', "title: 'VOID HORIZON', icon:", "title: profile.kind === 'private' ? 'VOID HORIZON — Private window' : 'VOID HORIZON', icon:"),
('src/main/browser-shell.ts', '      revision: ++this.stateRevision,', '      revision: ++this.stateRevision, profile: this.profile.kind, privateWindowsAvailable: this.windows.openPrivate !== undefined,'),
('src/main/browser-shell.ts', "      case 'state': break;", "      case 'state': break;\n      case 'new-private-window':\n        if (!this.windows.openPrivate || this.closing || this.window.isDestroyed()) throw new Error('Private window cannot be opened now');\n        await this.windows.openPrivate(); break;"),
('src/main/browser-shell.ts', "    if (ctrl && key === 'j') command", "    if (ctrl && input.shift && key === 'n') command = { action: 'new-private-window' };\n    else if (ctrl && key === 'j') command"),
('src/main/shield/pipeline.ts', '  get protectionStatus(): ShieldStatus | undefined { return this.currentStatus; }', '''  /** Seed independent Balanced/Strict choices from the current validated list set.
   * Never copy mode, exceptions, counters, observers or personal preferences.
   */
  copyProtectionTo(target: PolicyPipeline): void {
    if (this.catalog === undefined) return; // Fixture-only profiles have no catalog.
    target.shield = this.catalog.balanced.shield;
    target.configureModes(this.catalog.balanced.status, this.catalog.strict);
  }

  get protectionStatus(): ShieldStatus | undefined { return this.currentStatus; }'''),
('src/main/shield/pipeline.ts', '    this.observers.clear();\n    this.modeObservers.clear();', '    this.observers.clear();\n    this.modeObservers.clear();\n    this.exceptions.clear();'),
('src/main/shield/exceptions.ts', '  get size(): number {', '  clear(): void { this.sites.clear(); }\n\n  get size(): number {'),
('src/main/downloads.ts', '  private nextId = 1;', "  private readonly onWillDownload: (event: Electron.Event, item: DownloadItem, contents: WebContents) => void;\n  private nextId = 1;"),
('src/main/downloads.ts', "  private constructor(session: Session, private readonly kind: 'normal' | 'private') {\n    session.on('will-download', (event, item, contents) => {", "  private constructor(private readonly session: Session, private readonly kind: 'normal' | 'private') {\n    this.onWillDownload = (event, item, contents) => {"),
('src/main/downloads.ts', "      this.pump(ownerId);\n    });\n  }", "      this.pump(ownerId);\n    };\n    session.on('will-download', this.onWillDownload);\n  }\n\n  /** Retire a private session only after all window owners have unregistered. */\n  dispose(): void {\n    if (this.kind !== 'private' || this.owners.size) throw new Error('Close private download owners before disposal');\n    this.session.off('will-download', this.onWillDownload);\n    managers.delete(this.session); this.entries.clear(); this.dialogs.clear();\n    this.lastFolder = undefined; this.ask = false;\n  }"),
('src/main/profiles.ts', '  await profile.session.clearHostResolverCache();', '  await profile.session.clearHostResolverCache();\n  // Keep request protection active while service workers/storage are being cleared.\n  profile.downloads.dispose();\n  profile.pipeline.uninstall();'),
('src/ui/index.html', '<span class="brand">VOID HORIZON</span>', '<span class="brand">VOID HORIZON</span><span id="private-indicator" hidden>Private</span>'),
('src/ui/index.html', 'aria-label="New tab">+</button></div>', 'aria-label="New tab">+</button><button id="new-private-window" hidden title="New private window (Ctrl+Shift+N)" aria-label="New private window (Ctrl+Shift+N)">Private +</button></div>'),
('src/ui/index.html', '<h1 id="welcome-title">', '<p id="private-note" hidden>This window keeps its own cookies and site data in memory. Closing it clears them. Bookmarks, history and tabs are not saved. Saved downloads remain. Private browsing does not hide traffic from websites, your network or ISP.</p><h1 id="welcome-title">'),
('src/ui/browser.ts', "  current = state;", "  current = state;\n  const privateWindow = state.profile === 'private';\n  document.title = privateWindow ? 'VOID HORIZON — Private window' : 'VOID HORIZON';\n  element('private-indicator').hidden = !privateWindow;\n  element('private-note').hidden = !privateWindow;\n  element('new-private-window').hidden = !state.privateWindowsAvailable;"),
('src/ui/browser.ts', '`${state.fullscreen.origin} · Fullscreen · Esc to exit`', "`${privateWindow ? 'Private · ' : ''}${state.fullscreen.origin} · Fullscreen · Esc to exit`"),
('src/ui/browser.ts', "active?.deferred ? 'Your tab is ready.' : 'Room to explore.'", "active?.deferred ? 'Your tab is ready.' : privateWindow ? 'Your private horizon.' : 'Room to explore.'"),
('src/ui/browser.ts', "['back', 'forward', 'reload', 'stop', 'new-tab'] as const", "['back', 'forward', 'reload', 'stop', 'new-tab', 'new-private-window'] as const"),
('src/ui/browser.css', '.brand{font-size:12px;', '#private-indicator{font-size:11px;color:#65e5c6;border:1px solid #2d4147;border-radius:5px;padding:3px 6px;white-space:nowrap}#new-private-window{font-size:11px;white-space:nowrap;flex-shrink:0}#tabs{min-width:0}.brand{font-size:12px;'),
('src/main/main.ts', "import { app, dialog, session }", "import { app, BaseWindow, dialog, session }"),
('src/main/main.ts', "import { BrowserShell } from './browser-shell';", "import { BrowserWindows } from './browser-windows';"),
('src/main/main.ts', 'let shell: BrowserShell | undefined;', 'let windows: BrowserWindows | undefined;'),
('src/main/main.ts', '    if (shell) void shell.reveal(forwarded).catch(() => undefined);', '    if (windows) void windows.revealNormal(forwarded).catch(() => undefined);'),
('src/main/main.ts', 'onChange: () => shell?.refresh(),', 'onChange: () => windows?.refreshNormal(),'),
('src/main/main.ts', '''  const opened = new BrowserShell(root, profile, startup.status, preferences, updater, library, savedSession);
  await opened.open(target);
  shell = opened;
  // Launches that arrived during startup are handled once the window exists.
  for (const forwarded of pending.splice(0)) await opened.reveal(forwarded);''', '''  windows = new BrowserWindows(root, profile, startup.status, { preferences, updater, library, savedSession,
    cleanupFailed: () => dialog.showErrorBox('VOID HORIZON', 'Private-window cleanup could not finish. Close VOID HORIZON to discard its in-memory session. Saved downloads remain.'),
  });
  await windows.revealNormal(target);
  // Launches always target normal browsing, even if only private windows remain.
  for (const forwarded of pending.splice(0)) await windows.revealNormal(forwarded);'''),
('src/main/main.ts', "  app.on('window-all-closed', () => app.quit());", "  app.on('window-all-closed', () => {\n    void (windows?.settleClosures() ?? Promise.resolve()).then(() => { if (BaseWindow.getAllWindows().length === 0) app.quit(); });\n  });"),
('package.json', '    "test:beforeunload": "electron out/test/beforeunload/run.js",', '    "test:beforeunload": "electron out/test/beforeunload/run.js",\n    "test:private": "electron out/test/private/run.js",'),
('package.json', 'npm run test:beforeunload && npm run test:downloads', 'npm run test:beforeunload && npm run test:private && npm run test:downloads'),
])
