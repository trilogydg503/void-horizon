import path from 'node:path';
import { BaseWindow, WebContentsView, session, type Input } from 'electron';
import { STATE_CHANNEL, UI_URL, type BrowserCommand, type BrowserState, type SearchProvider, type ShieldStatus } from '../shared/browser';
import { resolveAddress } from './address';
import type { PreferenceStore } from './preferences';
import type { FilterUpdater } from './shield/filter-updates';
import type { BrowsingProfile } from './profiles';
import type { RequestDecisionEvent } from './shield/pipeline';
import { siteOf } from './shield/site';
import { isFreshTab, TabManager, WEBSITE_WEB_PREFERENCES } from './tabs';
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
  private readonly blocked = new Map<number, number>();
  private blockedTotal = 0;
  private readonly counted = new Set<number>();
  private readonly stopObserving: () => void;
  private readonly stopModeObserving: () => void;
  private publishTimer: NodeJS.Timeout | undefined;
  private panelOpen = false;
  private downloadsPanelOpen = false;
  private readonly unregisterDownloads: () => void;
  private readonly downloadOwner: number;

  constructor(root: string, private readonly profile: BrowsingProfile, private readonly shieldStatus: ShieldStatus,
    private readonly preferences?: PreferenceStore, private readonly updater?: FilterUpdater) {
    // Saved preferences belong to the normal profile only; private windows never read or write them.
    if (preferences !== undefined && profile.kind !== 'normal') throw new Error('Private profiles never use saved preferences');
    this.provider = preferences?.values.searchProvider ?? 'duckduckgo';
    this.window = new BaseWindow({ title: 'VOID HORIZON', icon: path.join(root, 'assets/icons/void-horizon.ico'), width: 1280, height: 800, minWidth: 640, minHeight: 400, backgroundColor: '#080d12' });
    this.downloadOwner = this.window.id;
    const uiSession = session.fromPartition(`horizon-ui-${this.window.id}`);
    installUiProtocol(uiSession, root);
    this.ui = new WebContentsView({ webPreferences: {
      ...WEBSITE_WEB_PREFERENCES, session: uiSession,
      preload: path.join(root, 'out/src/main/ui-preload.js'),
    } });
    this.window.contentView.addChildView(this.ui);
    // Transparent view so the Shield panel can float over the page while the UI is raised.
    this.ui.setBackgroundColor('#00000000');
    this.tabs = new TabManager(this.window, { topInset: 132, onChange: () => this.publish(), onInput: (input) => this.shortcut(input) });
    this.unregister = registerUiOwner(this.ui.webContents, (command) => this.command(command));
    this.stopObserving = profile.pipeline.addObserver((event) => this.observe(event));
    this.stopModeObserving = profile.pipeline.addModeObserver(() => this.publish());
    this.unregisterDownloads = profile.downloads.register(this.downloadOwner, { owns: (id) => this.tabs.has(id), changed: () => this.schedulePublish() });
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
      this.unregister(); this.unregisterDownloads(); this.stopObserving(); this.stopModeObserving(); clearTimeout(this.publishTimer); this.tabs.dispose();
      if (!this.ui.webContents.isDestroyed()) this.ui.webContents.close();
      uiSession.protocol.unhandle('void');
    });
    this.tabs.createTab(profile);
  }

  async open(input = 'about:blank'): Promise<void> {
    await this.ui.webContents.loadURL(UI_URL);
    await this.command({ action: 'navigate', input });
  }

  /** Another launch: bring this window forward; open its address like the address bar would. */
  async reveal(target?: string): Promise<void> {
    if (this.window.isDestroyed() || this.closing) return;
    if (this.window.isMinimized()) this.window.restore();
    this.window.show(); this.window.focus();
    if (target === undefined) return;
    // Reuse an untouched new tab; never replace a page the user has open.
    const active = this.tabs.active;
    if (!active || !isFreshTab(active)) await this.command({ action: 'new-tab' });
    await this.command({ action: 'navigate', input: target });
  }

  state(): BrowserState {
    return {
      tabs: this.tabs.all.map((tab) => {
        const url = tab.contents.getURL();
        const site = siteOf(url) ?? null;
        return {
          id: tab.id, title: tab.contents.getTitle().slice(0, 512), url,
          loading: tab.contents.isLoading(), audible: tab.contents.isCurrentlyAudible(),
          canGoBack: tab.contents.navigationHistory.canGoBack(), canGoForward: tab.contents.navigationHistory.canGoForward(),
          site, shieldOff: this.profile.pipeline.exceptions.has(site ?? undefined), blocked: this.blocked.get(tab.id) ?? 0,
        };
      }),
      activeId: this.tabs.active?.id ?? null, provider: this.provider, shield: this.profile.pipeline.protectionStatus ?? this.shieldStatus,
      blockedTotal: this.blockedTotal, panelOpen: this.panelIsOpen(),
      downloads: this.profile.downloads.list(this.downloadOwner), downloadFolder: this.profile.downloads.folder, downloadsPanelOpen: this.downloadsPanelOpen,
      preferences: { saved: this.preferences?.persistent ?? false, notice: this.preferences?.notice ?? '' },
      lists: this.updater?.state ?? null,
      message: this.messages.get(this.tabs.active?.id ?? 0) ?? DEFAULT_MESSAGE,
    };
  }

  async command(command: BrowserCommand): Promise<BrowserState> {
    const tab = this.tabs.active;
    if (tab && (command.action === 'back' || command.action === 'forward' || command.action === 'reload')) this.messages.delete(tab.id);
    // Tab changes stack website views above the UI; close the panel first.
    if (command.action === 'new-tab' || command.action === 'activate' || command.action === 'close' || command.action === 'navigate') this.setPanel(false);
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
      case 'search-provider': this.provider = command.provider; this.preferences?.update({ searchProvider: command.provider }); break;
      case 'shield-site': {
        const target = this.tabs.all.find((item) => item.id === command.id);
        if (!target) throw new Error('Tab does not belong to this window');
        if ((this.profile.pipeline.protectionStatus ?? this.shieldStatus).state !== 'active') throw new Error('Horizon Shield is not active');
        // The site is derived here from the tab's real URL, never taken from the UI.
        const site = siteOf(target.contents.getURL());
        if (site === undefined) throw new Error('This tab has no website');
        // Applies to new requests; never reloads a page on its own (Audio is King).
        this.profile.pipeline.exceptions.set(site, !command.enabled);
        this.preferences?.update({ siteExceptions: this.profile.pipeline.exceptions.list() });
        break;
      }
      case 'shield-mode': this.profile.pipeline.setMode(command.mode); this.preferences?.update({ shieldMode: command.mode }); break;
      // Downloads take seconds: start them and publish progress, never hold the IPC call open.
      case 'shield-lists-check': if (!this.updater) throw new Error('List updates are not available'); void this.updater.check(); break;
      case 'shield-lists-revert': if (!this.updater) throw new Error('List updates are not available'); void this.updater.revert(); break;
      case 'shield-panel': this.setPanel(command.open); break;
      case 'downloads-panel': this.setPanel(command.open, true); break;
      case 'download-cancel': this.profile.downloads.cancel(this.downloadOwner, command.id); break;
      case 'download-retry':
        if (!tab) throw new Error('Retry needs a tab');
        this.profile.downloads.retry(this.downloadOwner, command.id, tab.contents); break;
      case 'download-reveal': this.profile.downloads.reveal(this.downloadOwner, command.id); break;
    }
    this.publish();
    return this.state();
  }

  /** Re-send state after a change outside this window (list updates). */
  refresh(): void { this.publish(); }

  private publish(): void {
    if (this.window.isDestroyed()) return;
    for (const id of this.messages.keys()) if (!this.tabs.all.some((tab) => tab.id === id)) this.messages.delete(id);
    for (const id of this.blocked.keys()) if (!this.tabs.has(id)) this.blocked.delete(id);
    if (!this.ui.webContents.isDestroyed() && this.ui.webContents.getURL() === UI_URL)
      this.ui.webContents.send(STATE_CHANNEL, this.state());
  }

  private schedulePublish(): void {
    if (this.window.isDestroyed()) return;
    // Bursts of blocked requests are batched into one state update.
    if (this.publishTimer !== undefined) return;
    this.publishTimer = setTimeout(() => { this.publishTimer = undefined; this.publish(); }, 200);
  }

  /** Counts rule blocks once per request; a tab's count restarts when it starts loading a page. */
  private observe(event: RequestDecisionEvent): void {
    const id = event.webContentsId;
    if (id === undefined || !this.tabs.has(id)) return;
    if (event.resourceType === 'mainFrame') {
      if (this.blocked.delete(id)) this.schedulePublish();
      return;
    }
    if (event.decision.action !== 'block' || this.counted.has(event.requestId)) return;
    this.counted.add(event.requestId);
    if (this.counted.size > 4096) this.counted.delete(this.counted.values().next().value as number);
    this.blocked.set(id, (this.blocked.get(id) ?? 0) + 1);
    this.blockedTotal += 1;
    this.schedulePublish();
  }

  private panelIsOpen(): boolean {
    if (this.window.isDestroyed()) { this.panelOpen = false; this.downloadsPanelOpen = false; return false; }
    // A popup or new tab view added on top hides the panel; report what is actually visible.
    if ((this.panelOpen || this.downloadsPanelOpen) && this.window.contentView.children.at(-1) !== this.ui) { this.panelOpen = false; this.downloadsPanelOpen = false; }
    return this.panelOpen;
  }

  /** The panel is drawn by the trusted UI, so the UI view is raised above website views while open. */
  private setPanel(open: boolean, downloads = false): void {
    if (this.window.isDestroyed()) return;
    this.panelIsOpen();
    if (this.panelOpen === (open && !downloads) && this.downloadsPanelOpen === (open && downloads)) return;
    this.panelOpen = open && !downloads;
    this.downloadsPanelOpen = open && downloads;
    if (open) {
      this.window.contentView.addChildView(this.ui);
      this.ui.webContents.focus();
    } else {
      this.window.contentView.addChildView(this.ui, 0);
    }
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
    if (ctrl && key === 'j') command = { action: 'downloads-panel', open: !this.downloadsPanelOpen };
    else if (ctrl && key === 't') command = { action: 'new-tab' };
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
