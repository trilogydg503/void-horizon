import path from 'node:path';
import { BaseWindow, WebContentsView, session, type Input } from 'electron';
import { STATE_CHANNEL, UI_URL, type BrowserCommand, type BrowserState, type SearchProvider, type ShieldStatus } from '../shared/browser';
import { resolveAddress } from './address';
import type { BrowsingProfile } from './profiles';
import { TabManager, WEBSITE_WEB_PREFERENCES } from './tabs';
import { registerUiOwner } from './ui-ipc';
import { installUiProtocol } from './ui-protocol';

const DEFAULT_MESSAGE = 'Development preview';

export class BrowserShell {
  readonly window: BaseWindow;
  readonly ui: WebContentsView;
  readonly tabs: TabManager;
  private readonly messages = new Map<number, string>();
  private provider: SearchProvider = 'duckduckgo';
  private closing = false;
  private readonly unregister: () => void;

  constructor(root: string, private readonly profile: BrowsingProfile, private readonly shieldStatus: ShieldStatus) {
    this.window = new BaseWindow({ title: 'VOID HORIZON', icon: path.join(root, 'assets/icons/void-horizon.ico'), width: 1280, height: 800, minWidth: 640, minHeight: 400, backgroundColor: '#080d12' });
    const uiSession = session.fromPartition(`horizon-ui-${this.window.id}`);
    installUiProtocol(uiSession, root);
    this.ui = new WebContentsView({ webPreferences: {
      ...WEBSITE_WEB_PREFERENCES, session: uiSession,
      preload: path.join(root, 'out/src/main/ui-preload.js'),
    } });
    this.window.contentView.addChildView(this.ui);
    this.tabs = new TabManager(this.window, { topInset: 132, onChange: () => this.publish(), onInput: (input) => this.shortcut(input) });
    this.unregister = registerUiOwner(this.ui.webContents, (command) => this.command(command));
    this.ui.webContents.on('will-navigate', (event) => event.preventDefault());
    this.ui.webContents.on('will-frame-navigate', (event) => event.preventDefault());
    this.ui.webContents.on('will-redirect', (event) => event.preventDefault());
    this.ui.webContents.on('before-input-event', (event, input) => { if (this.shortcut(input, true)) event.preventDefault(); });
    const layout = (): void => {
      const { width, height } = this.window.getContentBounds();
      this.ui.setBounds({ x: 0, y: 0, width, height });
    };
    this.window.on('resize', layout);
    layout();
    this.window.on('close', (event) => {
      event.preventDefault();
      if (this.closing) return;
      this.closing = true;
      void this.tabs.closeAll().then(() => {
        this.closing = false;
        if (this.tabs.all.length === 0) this.window.destroy();
      });
    });
    this.window.on('closed', () => {
      this.unregister(); this.tabs.dispose();
      if (!this.ui.webContents.isDestroyed()) this.ui.webContents.close();
      uiSession.protocol.unhandle('void');
    });
    this.tabs.createTab(profile);
  }

  async open(input = 'about:blank'): Promise<void> {
    await this.ui.webContents.loadURL(UI_URL);
    await this.command({ action: 'navigate', input });
  }

  state(): BrowserState {
    return {
      tabs: this.tabs.all.map((tab) => ({
        id: tab.id, title: tab.contents.getTitle().slice(0, 512), url: tab.contents.getURL(),
        loading: tab.contents.isLoading(), audible: tab.contents.isCurrentlyAudible(),
        canGoBack: tab.contents.navigationHistory.canGoBack(), canGoForward: tab.contents.navigationHistory.canGoForward(),
      })),
      activeId: this.tabs.active?.id ?? null, provider: this.provider, shield: this.shieldStatus,
      message: this.messages.get(this.tabs.active?.id ?? 0) ?? DEFAULT_MESSAGE,
    };
  }

  async command(command: BrowserCommand): Promise<BrowserState> {
    const tab = this.tabs.active;
    if (tab && (command.action === 'back' || command.action === 'forward' || command.action === 'reload')) this.messages.delete(tab.id);
    switch (command.action) {
      case 'state': break;
      case 'new-tab': this.tabs.createTab(this.profile); this.focusAddress(); break;
      case 'activate': case 'close': {
        if (!this.tabs.all.some((item) => item.id === command.id)) throw new Error('Tab does not belong to this window');
        if (command.action === 'activate') this.tabs.activate(command.id);
        else {
          await this.tabs.closeTab(command.id);
          // A window close may have started while this tab unloaded; never reopen into it.
          if (!this.tabs.all.length && !this.closing && !this.window.isDestroyed()) this.tabs.createTab(this.profile);
        }
        break;
      }
      case 'navigate':
        if (!tab) break;
        try {
          const url = resolveAddress(command.input, this.provider);
          this.messages.delete(tab.id);
          // Do not keep IPC pending for a slow remote navigation.
          void this.tabs.navigate(tab, url).catch((error: unknown) => {
            if (tab.contents.isDestroyed() || !this.tabs.all.includes(tab)) return;
            const code = (error as { code?: string }).code;
            if (code === 'ERR_ABORTED') return;
            this.messages.set(tab.id, 'Page could not load. Check the address or connection; HTTPS errors require explicit action.');
            this.publish();
          });
          if (url !== 'about:blank') tab.contents.focus();
        } catch (error: unknown) { this.messages.set(tab.id, error instanceof Error ? error.message : 'Invalid address'); }
        break;
      case 'back': if (tab?.contents.navigationHistory.canGoBack()) tab.contents.navigationHistory.goBack(); break;
      case 'forward': if (tab?.contents.navigationHistory.canGoForward()) tab.contents.navigationHistory.goForward(); break;
      case 'reload': tab?.contents.reload(); break;
      case 'stop': tab?.contents.stop(); break;
      case 'search-provider': this.provider = command.provider; break;
    }
    this.publish();
    return this.state();
  }

  private publish(): void {
    for (const id of this.messages.keys()) if (!this.tabs.all.some((tab) => tab.id === id)) this.messages.delete(id);
    if (!this.ui.webContents.isDestroyed() && this.ui.webContents.getURL() === UI_URL)
      this.ui.webContents.send(STATE_CHANNEL, this.state());
  }

  private focusAddress(): void {
    this.ui.webContents.focus();
    // Only the fixed trusted UI receives this fixed script; no page input is evaluated.
    void this.ui.webContents.executeJavaScript("document.getElementById('address').focus(); document.getElementById('address').select();").catch(() => undefined);
  }

  private shortcut(input: Input, fromUi = false): boolean {
    if (input.type !== 'keyDown') return false;
    const key = input.key.toLowerCase();
    const ctrl = input.control && !input.alt && !input.meta;
    let command: BrowserCommand | undefined;
    if (ctrl && key === 'l' || input.alt && key === 'd') { this.focusAddress(); return true; }
    if (ctrl && key === 't') command = { action: 'new-tab' };
    else if (ctrl && key === 'w' && this.tabs.active) command = { action: 'close', id: this.tabs.active.id };
    else if (key === 'f5' || ctrl && key === 'r') command = { action: 'reload' };
    else if (input.alt && key === 'arrowleft') command = { action: 'back' };
    else if (input.alt && key === 'arrowright') command = { action: 'forward' };
    // The trusted UI handles its own Escape so an address edit is discarded before loading stops.
    else if (key === 'escape' && !fromUi && this.tabs.active?.contents.isLoading()) command = { action: 'stop' };
    else if (ctrl && (key === 'tab' || /^[1-9]$/.test(key))) {
      const all = this.tabs.all;
      const index = all.findIndex((tab) => tab.id === this.tabs.active?.id);
      const target = key === 'tab' ? all[(index + (input.shift ? -1 : 1) + all.length) % all.length] : key === '9' ? all.at(-1) : all[Number(key) - 1];
      if (target) command = { action: 'activate', id: target.id };
    }
    if (!command) return false;
    void this.command(command).catch(() => undefined);
    return true;
  }
}
