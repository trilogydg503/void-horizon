"""Install the fixed early player preload with owned read-only policy and live updates."""
from patchlib import apply

apply('YouTube player integration', [
    ('src/main/profiles.ts', "import { session as electronSession, webContents, type Session } from 'electron';",
     "import { session as electronSession, webContents, type Session } from 'electron';\nimport path from 'node:path';"),
    ('src/main/profiles.ts', "  session.registerPreloadScript({ type: 'frame', filePath: COSMETIC_PRELOAD_PATH });",
     "  session.registerPreloadScript({ type: 'frame', filePath: COSMETIC_PRELOAD_PATH });\n  session.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'shield/youtube-preload.js') });"),
    ('src/main/shield/exceptions.ts', '  private readonly sites = new Set<string>();',
     '  private readonly sites = new Set<string>();\n  private readonly observers = new Set<() => void>();'),
    ('src/main/shield/exceptions.ts', '  set(site: string, off: boolean): void {\n    if (!off) {\n      this.sites.delete(site);',
     '  set(site: string, off: boolean): void {\n    const wasOff = this.sites.has(site);\n    if (!off) {\n      this.sites.delete(site);\n      if (wasOff) this.notify();'),
    ('src/main/shield/exceptions.ts', '    this.sites.add(site);', '    this.sites.add(site);\n    if (!wasOff) this.notify();'),
    ('src/main/shield/exceptions.ts', '  clear(): void { this.sites.clear(); }',
     '''  clear(): void { if (this.sites.size) { this.sites.clear(); this.notify(); } }

  addObserver(observer: () => void): () => void {
    this.observers.add(observer);
    return () => this.observers.delete(observer);
  }

  private notify(): void {
    for (const observer of this.observers) { try { observer(); } catch { /* Policy observers cannot prevent an exception. */ } }
  }'''),
    ('src/main/shield/cosmetics.ts', "import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron';",
     "import { ipcMain, type IpcMainEvent, type IpcMainInvokeEvent, type WebContents } from 'electron';\nimport { isPlayerOrigin } from './youtube-policy';"),
    ('src/main/shield/cosmetics.ts', 'export function installCosmeticIpc(isWebsiteTab: (contents: WebContents) => boolean): void {',
     'export function installCosmeticIpc(isWebsiteTab: (contents: WebContents) => boolean, fixturePlayerOrigins: readonly string[] = []): void {'),
    ('src/main/shield/cosmetics.ts', '  installed = true;\n\n  ipcMain.handle',
     '''  installed = true;
  const subscribed = new WeakSet<WebContents>();
  const playerEnabled = (contents: WebContents, url: string): boolean => {
    const pipeline = PolicyPipeline.forSession(contents.session);
    return pipeline !== undefined && isPlayerOrigin(url, fixturePlayerOrigins) &&
      pipeline.shieldEngine.lists.includes('EasyList') && !pipeline.exceptions.has(siteOf(url));
  };
  ipcMain.on('horizon:youtube-player-policy', (event: IpcMainEvent) => {
    let reply: boolean | null = null;
    try {
      const url = trustedTopFrameUrl(event, isWebsiteTab);
      if (url === undefined || !isPlayerOrigin(url, fixturePlayerOrigins) ||
          event.senderFrame?.origin !== new URL(url).origin) return;
      const pipeline = PolicyPipeline.forSession(event.sender.session);
      if (!pipeline) return;
      const contents = event.sender;
      if (!subscribed.has(contents)) {
        subscribed.add(contents);
        const update = (): void => {
          if (!contents.isDestroyed()) contents.send('horizon:youtube-player-state', playerEnabled(contents, contents.mainFrame.url));
        };
        const mode = pipeline.addModeObserver(update);
        const exception = pipeline.exceptions.addObserver(update);
        contents.once('destroyed', () => { mode(); exception(); subscribed.delete(contents); });
      }
      reply = playerEnabled(contents, url);
    } catch { /* A frame can disappear during validation. */ } finally { event.returnValue = reply; }
  });

  ipcMain.handle'''),
    ('src/main/shield/cosmetics.ts', '  event: IpcMainInvokeEvent,\n  isWebsiteTab:',
     '  event: IpcMainInvokeEvent | IpcMainEvent,\n  isWebsiteTab:'),
])
