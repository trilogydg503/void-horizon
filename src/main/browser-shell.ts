import fs from 'node:fs';
import path from 'node:path';
import { BaseWindow, WebContentsView, clipboard, dialog, session, shell, type DownloadItem, type Input, type WebContents } from 'electron';
import { ADDRESS_INPUT_LIMIT, PASTE_AND_GO_CHANNEL, STATE_CHANNEL, UI_URL, type BrowserCommand, type BrowserState, type LibraryState, type SearchProvider, type ShareState, type ShieldStatus, type ViewerTabState } from '../shared/browser';
import { cleanShareUrl, mailtoLink, qrPath, shareableUrl, shareTitle } from './page-share';
import { resolveAddress } from './address';
import { httpFallbackFor } from './local-http';
import { completeBookmark } from './bookmark-completion';
import { ClosedTabs } from './closed-tabs';
import { PageTools } from './page-tools';
import { BookmarkImporter } from './bookmark-import';
import { BookmarkExporter } from './bookmark-export';
import { FULLSCREEN_STRIP_HEIGHT } from './fullscreen';
import type { Placement } from './window-placement';
import { type BookmarkStore, libraryUrl } from './bookmarks';
import type { HistoryStore } from './history';
import type { SessionStore } from './session-restore';
import type { PreferenceStore } from './preferences';
import type { FilterUpdater } from './shield/filter-updates';
import type { BrowsingProfile } from './profiles';
import type { RequestDecisionEvent } from './shield/pipeline';
import type { FilterSchedule } from './shield/filter-schedule';
import type { AppUpdater } from './update/app-updater';
import { RequestInspector } from './shield/inspector';
import { siteOf } from './shield/site';
import { isBlankTab, isFreshTab, TabManager, WEBSITE_WEB_PREFERENCES, type Tab } from './tabs';
import { chosenDestination, copyDownload, destinationKind, downloadKind, downloadSource, pageSource, safeDownloadName } from './download-path';
import { chosenDownloadFolder } from './download-folder';
import { ensureInternetZone, MAX_VIEWER_DOCUMENTS, viewerToken, viewerUrl, type ViewerDocument } from './document-viewer';
import { viewerChoice } from './viewer-format';
import { pdfAction, pdfFrame } from './pdf-controls';
import { ensurePdfExport, pdfExportSource } from './pdf-export';
import { registerUiOwner } from './ui-ipc';
import { installUiProtocol } from './ui-protocol';
import { thirdPartyCookiesBlocked } from './cookie-policy';
import { currentTheme, forceDarkError, forceDarkPagesEnabled, onColorsChange, setForceDarkPages, setTheme, windowBackground } from './appearance';
import { TextEditing, type TextEditingBackend } from './text-editing';
import { isOpenableLink, isSaveableLink } from './text-edit-policy';
import type { SerialRequest } from './serial';

const DEFAULT_MESSAGE = 'Development preview';
type PanelKind = 'shield' | 'downloads' | 'bookmarks' | 'history' | 'page-tools' | 'share' | 'about' | 'serial';
/** Normal-profile bookmarks and history; private windows never receive them. */
export interface Library { readonly bookmarks: BookmarkStore; readonly history: HistoryStore }

export class BrowserShell {
  readonly window: BaseWindow;
  readonly ui: WebContentsView;
  readonly tabs: TabManager;
  private readonly editing: TextEditing;
  private readonly messages = new Map<number, string>();
  /** BUG-136: per tab, the http: address the owner may open after a local device failed over HTTPS. */
  private readonly httpOffers = new Map<number, string>();
  private provider: SearchProvider = 'duckduckgo';
  private closing = false;
  private windowClose: Promise<void> | undefined;
  private initializing = true;
  private readonly unregister: () => void;
  private readonly inspector: RequestInspector;
  private readonly blocked = new Map<number, number>();
  private blockedTotal = 0;
  private readonly counted = new Set<number>();
  private readonly stopObserving: () => void;
  private readonly stopModeObserving: () => void;
  private readonly stopSessionObserving: (() => void) | undefined;
  private publishTimer: NodeJS.Timeout | undefined;
  private panel: PanelKind | undefined;
  private stateRevision = 0;
  private historyQuery = '';
  /** Why the last folder create/rename was refused; '' after success or reopening Bookmarks. */
  private folderNotice = '';
  private readonly closedTabs: ClosedTabs;
  private readonly bookmarkImporter: BookmarkImporter | undefined;
  private readonly bookmarkExporter: BookmarkExporter | undefined;
  private readonly pageTools = new PageTools(() => this.publish());
  private readonly unregisterDownloads: () => void;
  private readonly stopPermissionObserving: () => void;
  private readonly downloadOwner: number;
  /** This window's tabs showing a document view → viewer token. */
  private readonly viewerTabs = new Map<number, string>();
  private viewerSaving = false;
  private shareNotice = '';
  private shareQr: { url: string; qr: { size: number; path: string } | null } | undefined;
  /** BUG-139: the Web Serial chooser shown in this window, if any. */
  private serialRequest: SerialRequest | undefined;
  private readonly unregisterSerial: () => void;
  /** BUG-146: restored bounds and maximized state last seen while neither minimized nor fullscreen. */
  private lastPlacement: Placement;

  constructor(root: string, private readonly profile: BrowsingProfile, private readonly shieldStatus: ShieldStatus,
    private readonly preferences?: PreferenceStore, private readonly updater?: FilterUpdater, private readonly library?: Library, private readonly savedSession?: SessionStore, private readonly windows: { openPrivate?: (input?: string) => Promise<void>; schedule?: FilterSchedule; appUpdater?: AppUpdater; editing?: TextEditingBackend;
      placement?: { initial: Placement; remember?: (placement: Placement) => void } } = {}) {
    // Saved preferences belong to the normal profile only; private windows never read or write them.
    if (preferences !== undefined && profile.kind !== 'normal') throw new Error('Private profiles never use saved preferences');
    if (library !== undefined && profile.kind !== 'normal') throw new Error('Private profiles never use saved bookmarks or history');
    if (savedSession !== undefined && profile.kind !== 'normal') throw new Error('Private profiles never use saved tabs');
    this.closedTabs = new ClosedTabs(profile.kind === 'normal');
    this.inspector = new RequestInspector(profile.kind === 'private');
    this.provider = preferences?.values.searchProvider ?? 'duckduckgo';
    // BUG-146: the window manager says where this window opens. A shell built directly (tests) keeps 1280x800, centred.
    const initial = windows.placement?.initial;
    this.window = new BaseWindow({ title: profile.kind === 'private' ? 'VOID HORIZON — Private window' : 'VOID HORIZON', icon: path.join(root, 'assets/icons/void-horizon.ico'), ...(initial?.bounds ?? { width: 1280, height: 800 }), show: initial?.maximized !== true, minWidth: 640, minHeight: 400, backgroundColor: windowBackground() });
    // maximize() also shows the window, but without the focus a newly shown window gets.
    if (initial?.maximized === true) { this.window.maximize(); this.window.focus(); }
    this.lastPlacement = { bounds: initial?.bounds ?? this.window.getBounds(), maximized: initial?.maximized === true };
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
    // The native backdrop shows while the UI repaints; it follows the theme too.
    const stopColors = onColorsChange(() => { if (!this.window.isDestroyed()) this.window.setBackgroundColor(windowBackground()); });
    this.window.once('closed', stopColors);
    this.editing = new TextEditing(this.window, (contents) => contents === this.ui.webContents
      || contents === this.tabs.active?.contents && this.openPanel() === undefined, profile.kind === 'private', windows.editing,
      { openTab: (url) => this.openLinkTab(url),
        openPrivate: profile.kind === 'normal' && windows.openPrivate ? (url) => this.openLinkPrivate(url) : undefined,
        saveLink: (contents, url) => this.saveLinkAs(contents, url) },
      { contents: this.ui.webContents, focused: () => this.addressFocused(), go: (text) => this.pasteAndGo(text) });
    this.editing.attach(this.ui.webContents);
    this.tabs = new TabManager(this.window, { onContents: (contents) => { this.editing.attach(contents); this.explainCrashes(contents); this.forgetHttpOffer(contents); }, topInset: 132, onChange: () => this.publish(), onInput: (input) => this.shortcut(input),
      onVisit: (tab, url) => this.library?.history.record(tab.id, url), onTitle: (tab, title) => this.library?.history.title(tab.id, title),
      onNavigationError: (tab, error) => this.navigationError(tab.id, error),
      onClosed: (saved) => { this.closedTabs.remember(saved.url, saved.title); this.publish(); },
      allowPdfViewer: (tab) => this.viewerDocument(tab)?.choice.kind === 'pdf' && viewerToken(tab.contents.getURL()) !== undefined });
    this.bookmarkImporter = library ? new BookmarkImporter(this.window, library.bookmarks, () => this.publish()) : undefined;
    this.bookmarkExporter = library ? new BookmarkExporter(this.window, library.bookmarks, () => this.publish()) : undefined;
    this.unregister = registerUiOwner(this.ui.webContents, (command) => this.command(command),
      (input) => this.library ? completeBookmark(input, this.library.bookmarks.list().map((item) => item.url)) ?? this.library.history.complete(input) : null);
    this.stopObserving = profile.pipeline.addObserver((event) => this.observe(event));
    this.stopModeObserving = profile.pipeline.addModeObserver(() => this.publish());
    this.stopPermissionObserving = profile.permissions.addObserver(() => this.schedulePublish());
    this.unregisterSerial = profile.permissions.serial.register({
      owns: (contents) => this.tabs.all.some((tab) => tab.contents === contents),
      show: (request) => this.showSerial(request),
      changed: (request) => { if (request === this.serialRequest) this.publish(); },
      settled: (request) => this.serialSettled(request),
    });
    this.stopSessionObserving = savedSession?.addObserver(() => this.publish());
    this.unregisterDownloads = profile.downloads.register(this.downloadOwner, { owns: (id) => this.tabs.has(id), changed: () => this.schedulePublish(), window: this.window,
      viewer: (item, contents) => this.openViewer(item, contents), viewerSave: (item, contents) => this.viewerSave(item, contents),
      pdfExport: (url, contents) => pdfExportSource(contents, url) });
    this.ui.webContents.on('will-navigate', (event) => event.preventDefault());
    this.ui.webContents.on('will-frame-navigate', (event) => event.preventDefault());
    this.ui.webContents.on('will-redirect', (event) => event.preventDefault());
    this.ui.webContents.on('before-input-event', (event, input) => { if (this.shortcut(input, true)) event.preventDefault(); });
    const layout = (): void => this.layoutUi();
    this.window.on('resize', layout);
    // BUG-132: restoring from minimized raises no resize, so state changed meanwhile applies here.
    this.window.on('restore', layout);
    this.window.on('maximize', layout);
    layout();
    const sample = (): void => this.samplePlacement();
    this.window.on('resize', sample); this.window.on('moved', sample); this.window.on('maximize', sample);
    this.window.on('unmaximize', sample); this.window.on('restore', sample); this.window.on('leave-full-screen', sample);
    sample();
    this.window.on('close', (event) => {
      event.preventDefault();
      if (this.closing) return;
      this.saveTabs(); this.savedSession?.flush();
      this.samplePlacement(); windows.placement?.remember?.(this.lastPlacement);
      this.closing = true;
      this.windowClose = this.tabs.closeAll().then(() => {
        this.closing = false;
        if (this.tabs.all.length === 0) this.window.destroy();
        else { this.saveTabs(); this.savedSession?.flush(); }
      }).finally(() => { this.closing = false; this.windowClose = undefined; });
    });
    this.window.on('closed', () => {
      this.bookmarkImporter?.dispose(); this.inspector.dispose();
      for (const token of this.viewerTabs.values()) this.profile.viewer.remove(token);
      this.viewerTabs.clear();
      this.cancelSerial(); this.unregister(); this.unregisterSerial(); this.unregisterDownloads(); this.stopObserving(); this.stopModeObserving(); this.stopSessionObserving?.(); this.stopPermissionObserving(); clearTimeout(this.publishTimer); this.pageTools.dispose(); this.tabs.dispose();
      this.library?.history.flush(); this.savedSession?.flush();
      if (!this.ui.webContents.isDestroyed()) this.ui.webContents.close();
      uiSession.protocol.unhandle('void');
    });
    const restored = this.savedSession?.snapshot.tabs ?? [];
    // A saved blank tab has nothing to load: it returns as an ordinary new tab, not a dormant one.
    if (restored.length) for (const restore of restored) this.tabs.createTab(profile, { activate: false, restore: restore.url === 'about:blank' ? undefined : restore });
    else this.tabs.createTab(profile);
  }

  async open(input?: string): Promise<void> {
    try {
      await this.ui.webContents.loadURL(UI_URL);
      const restored = this.savedSession?.snapshot;
      if (restored?.tabs.length) {
        // An explicit launch address opens beside saved tabs without loading them.
        if (input !== undefined) { this.tabs.createTab(this.profile); await this.command({ action: 'navigate', input }); }
        else this.tabs.activate(this.tabs.all[restored.activeIndex]!.id, false);
      } else await this.command({ action: 'navigate', input: input ?? 'about:blank' });
    } catch (error: unknown) {
      // BUG-112: the user closed this window while it was starting. That is a normal close,
      // not a startup failure; `initializing` stays set so saved tabs are never overwritten.
      if (this.window.isDestroyed() || this.closing) return;
      throw error;
    }
    this.initializing = false;
    this.publish();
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
    const panel = this.openPanel();
    this.inspector.retain(new Set(this.tabs.all.map((tab) => tab.id)));
    return {
      revision: ++this.stateRevision, profile: this.profile.kind, privateWindowsAvailable: this.windows.openPrivate !== undefined,
      inspector: this.inspector.state(), permissions: this.profile.permissions.state(this.tabs.active?.contents),
      serialChooser: panel === 'serial' && this.serialRequest?.open ? this.serialRequest.state() : null,
      fullscreen: this.tabs.fullscreen.state(),
      bookmarkImport: this.bookmarkImporter?.state() ?? null,
      pageTools: this.pageTools.state(this.tabs.active), pageToolsPanelOpen: panel === 'page-tools',
      share: this.shareState(panel),
      tabs: this.tabs.all.map((tab) => {
        const url = tab.restore?.url ?? tab.contents.getURL();
        const site = tab.restorePending ? null : siteOf(url) ?? null;
        return {
          id: tab.id, title: tab.restore?.title ?? this.tabTitle(tab), url,
          loading: tab.contents.isLoading(), audible: tab.contents.isCurrentlyAudible(), deferred: tab.restorePending, fresh: isFreshTab(tab), viewer: this.viewerState(tab), hasPdf: pdfFrame(tab.contents) !== undefined, crashed: tab.contents.isCrashed(),
          canGoBack: tab.contents.navigationHistory.canGoBack(), canGoForward: tab.contents.navigationHistory.canGoForward(),
          site, shieldOff: this.profile.pipeline.exceptions.has(site ?? undefined), blocked: this.blocked.get(tab.id) ?? 0,
        };
      }),
      canReopenClosed: this.closedTabs.available,
      activeId: this.tabs.active?.id ?? null, provider: this.provider, shield: this.profile.pipeline.protectionStatus ?? this.shieldStatus,
      blockedTotal: this.blockedTotal, panelOpen: panel === 'shield',
      downloadHistory: this.profile.downloads.historyState(),
      downloads: this.profile.downloads.list(this.downloadOwner), downloadFolder: this.profile.downloads.folder, downloadsPanelOpen: panel === 'downloads',
      downloadAsk: this.profile.downloads.askWhereToSave,
      downloadFolderState: this.profile.downloads.folderState(this.downloadOwner),
      bookmarksPanelOpen: panel === 'bookmarks', historyPanelOpen: panel === 'history', library: this.libraryState(panel),
      preferences: { saved: this.preferences?.persistent ?? false, notice: this.preferences?.notice ?? '' },
      lists: this.updater?.state ?? null, listSchedule: this.windows.schedule?.state ?? null, listCatalog: this.updater?.catalog ?? null,
      cookies: { available: this.profile.kind === 'normal' && this.preferences !== undefined, saved: this.preferences?.values.blockThirdPartyCookies ?? false, active: thirdPartyCookiesBlocked() },
      youtubeAds: { available: this.profile.kind === 'normal' && this.preferences !== undefined, enabled: this.profile.pipeline.removeYouTubeVideoAds },
      appearance: { available: this.profile.kind === 'normal' && this.preferences !== undefined, theme: currentTheme(), forceDarkPages: forceDarkPagesEnabled(), error: forceDarkError() },
      aboutPanelOpen: panel === 'about', appUpdate: this.windows.appUpdater?.state ?? null,
      restore: { saved: this.savedSession?.persistent ?? false, notice: this.savedSession?.notice ?? '' },
      httpFallback: this.httpOffers.get(this.tabs.active?.id ?? 0) ?? null,
      message: [this.messages.get(this.tabs.active?.id ?? 0) ?? DEFAULT_MESSAGE, this.savedSession?.notice].filter(Boolean).join(' '),
    };
  }

  async command(command: BrowserCommand): Promise<BrowserState> {
    const tab = this.tabs.active;
    if (tab && (command.action === 'back' || command.action === 'forward' || command.action === 'reload')) { this.messages.delete(tab.id); this.httpOffers.delete(tab.id); }
    // Tab changes stack website views above the UI; close the panel first.
    if (command.action === 'reopen-closed-tab' || command.action === 'new-tab' || command.action === 'activate' || command.action === 'close' || command.action === 'navigate') this.setPanel(false);
    switch (command.action) {
      case 'state': break;
      case 'new-private-window':
        if (!this.windows.openPrivate || this.closing || this.window.isDestroyed()) throw new Error('Private window cannot be opened now');
        await this.windows.openPrivate(); break;
      case 'fullscreen-toggle': this.setPanel(false); this.tabs.fullscreen.toggleWindow(); break;
      case 'fullscreen-exit': this.tabs.fullscreen.escape(); tab?.contents.focus(); break;
      case 'page-tools-panel': {
        const opening = command.open && this.openPanel() !== 'page-tools';
        this.setPanel(command.open, 'page-tools');
        if (opening && this.pageTools.available(tab)) this.pageTools.next(tab, true);
        break;
      }
      case 'page-find': case 'page-find-next': case 'page-zoom':
        if (!tab || tab.id !== command.id || !this.tabs.has(command.id)) throw new Error('Page tools require the active owned tab');
        if (!this.pageTools.available(tab)) break;
        if (command.action !== 'page-zoom' && this.openPanel() !== 'page-tools') throw new Error('Find panel is closed');
        if (command.action === 'page-find') this.pageTools.find(tab, command.query, command.matchCase);
        else if (command.action === 'page-find-next') this.pageTools.next(tab, command.forward);
        else this.pageTools.zoom(tab, command.direction);
        break;
      case 'reopen-closed-tab': {
        if (this.closing || this.window.isDestroyed()) break;
        const restore = this.closedTabs.take();
        if (restore) this.tabs.createTab(this.profile, { restore });
        break;
      }
      case 'new-tab': this.tabs.createTab(this.profile); this.focusAddress(); break;
      case 'activate': case 'close': {
        if (!this.tabs.all.some((item) => item.id === command.id)) throw new Error('Tab does not belong to this window');
        if (command.action === 'activate') this.tabs.activate(command.id);
        else {
          await this.tabs.closeTab(command.id);
          // A tab Stay is not completion of an overlapping window close. Join its
          // continuation so the next explicit close cannot be dropped as in-flight.
          await this.windowClose;
          // A window close may have started while this tab unloaded; never reopen into it.
          if (!this.tabs.all.length && !this.closing && !this.window.isDestroyed()) this.tabs.createTab(this.profile);
        }
        break;
      }
      case 'move-tab':
        // Owner request 2026-12-07. Only this window's tabs; the range check is in TabManager.move.
        if (!this.tabs.has(command.id)) throw new Error('Tab does not belong to this window');
        if (this.closing || this.window.isDestroyed()) break;
        this.tabs.move(command.id, command.index); break;
      case 'navigate':
        if (!tab) break;
        this.httpOffers.delete(tab.id);
        try {
          const url = resolveAddress(command.input, this.provider);
          this.messages.delete(tab.id);
          // Do not keep IPC pending for a slow remote navigation.
          void this.tabs.navigate(tab, url).catch((error: unknown) => {
            if (tab.contents.isDestroyed() || !this.tabs.all.includes(tab)) return;
            const code = (error as { code?: string }).code;
            if (code === 'ERR_ABORTED') return;
            this.navigationError(tab.id, error, url);
          });
          if (url !== 'about:blank') tab.contents.focus();
        } catch (error: unknown) { this.messages.set(tab.id, error instanceof Error ? error.message : 'Invalid address'); }
        break;
      case 'http-fallback': {
        // BUG-136: the address comes from this tab's own failed HTTPS load, never from the UI.
        if (!tab || tab.id !== command.id || !this.tabs.has(command.id)) throw new Error('HTTP offer requires the active owned tab');
        const offer = this.httpOffers.get(tab.id);
        if (offer === undefined) throw new Error('This tab has no HTTP offer');
        this.httpOffers.delete(tab.id); this.messages.delete(tab.id);
        void this.tabs.navigate(tab, offer).catch((error: unknown) => {
          if (tab.contents.isDestroyed() || !this.tabs.all.includes(tab) || (error as { code?: string }).code === 'ERR_ABORTED') return;
          this.navigationError(tab.id, error, offer);
        });
        tab.contents.focus();
        break;
      }
      case 'back': if (tab?.contents.navigationHistory.canGoBack()) tab.contents.navigationHistory.goBack(); break;
      case 'forward': if (tab?.contents.navigationHistory.canGoForward()) tab.contents.navigationHistory.goForward(); break;
      case 'reload':
        if (tab?.restore) { tab.restorePending = true; this.tabs.activate(tab.id); }
        else tab?.contents.reload();
        break;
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
      case 'permission-set':
        if (!tab || tab.id !== command.id || !this.tabs.has(command.id) || this.openPanel() !== 'shield') throw new Error('Open the active page permissions first');
        this.profile.permissions.set(tab.contents, command.top, command.origin, command.kind, command.allowed); break;
      case 'permission-revoke':
        if (this.openPanel() !== 'shield') throw new Error('Open Horizon Shield first');
        this.profile.permissions.revoke(command.top, command.origin, command.kind); break;
      case 'permissions-clear':
        if (this.openPanel() !== 'shield') throw new Error('Open Horizon Shield first');
        this.profile.permissions.clear(); break;
      case 'shield-mode': this.profile.pipeline.setMode(command.mode); this.preferences?.update({ shieldMode: command.mode }); break;
      // Downloads take seconds: start them and publish progress, never hold the IPC call open.
      case 'shield-auto-update':
        if (!this.windows.schedule || this.profile.kind !== 'normal' || command.enabled && !this.windows.schedule.state.available) throw new Error('Automatic checks are unavailable');
        this.preferences?.update({ autoUpdateLists: command.enabled });
        this.windows.schedule.setEnabled(command.enabled); break;
      case 'shield-lists-check': if (!this.updater) throw new Error('List updates are not available'); void this.updater.check(); break;
      case 'shield-lists-revert': if (!this.updater) throw new Error('List updates are not available'); void this.updater.revert(); break;
      case 'block-third-party-cookies':
        if (!this.preferences || this.profile.kind !== 'normal' || this.openPanel() !== 'shield') throw new Error('Cookie choices are not available');
        // A process-wide Chromium switch: saved now, applied at the next launch. Nothing reloads.
        this.preferences.update({ blockThirdPartyCookies: command.enabled }); break;
      case 'youtube-video-ads':
        if (!this.preferences || this.profile.kind !== 'normal' || this.openPanel() !== 'shield') throw new Error('YouTube video ad choices are not available');
        // BUG-128: open YouTube pages switch future player data; nothing reloads (Audio is King).
        this.profile.pipeline.setRemoveYouTubeVideoAds(command.enabled);
        this.preferences.update({ removeYouTubeVideoAds: command.enabled }); break;
      case 'shield-list-enabled':
        if (!this.updater || this.profile.kind !== 'normal' || this.openPanel() !== 'shield') throw new Error('Filter list choices are not available');
        // Refusals throw here; the off-thread rebuild publishes its own progress.
        void this.updater.setListEnabled(command.name, command.enabled); break;
      case 'inspector-open':
        if (command.open && this.openPanel() !== 'shield') throw new Error('Open Horizon Shield first');
        if (command.open) this.inspector.open(); else this.inspector.close();
        break;
      case 'inspector-pause':
        if (!this.inspector.state().open) throw new Error('Request inspector is closed');
        this.inspector.pause(command.paused); break;
      case 'inspector-clear':
        if (!this.inspector.state().open) throw new Error('Request inspector is closed');
        this.inspector.clear(); break;
      case 'shield-panel': this.setPanel(command.open); break;
      case 'share-panel': this.shareNotice = ''; this.setPanel(command.open, 'share'); break;
      case 'about-panel': this.setPanel(command.open, 'about'); break;
      case 'serial-choose': case 'serial-cancel': {
        if (this.openPanel() !== 'serial' || !this.serialRequest || this.serialRequest.id !== command.request) throw new Error('Serial port chooser is closed');
        const request = this.serialRequest;
        // An unlisted port throws here and leaves the chooser open.
        if (command.action === 'serial-choose') request.choose(command.port); else request.cancel();
        if (!request.contents.isDestroyed() && request.contents === this.tabs.active?.contents) request.contents.focus();
        break;
      }
      case 'appearance-theme': case 'force-dark-pages':
        if (!this.preferences || this.profile.kind !== 'normal' || this.openPanel() !== 'about') throw new Error('Appearance choices are not available');
        // Live in every window; nothing reloads (Audio is King).
        if (command.action === 'appearance-theme') { setTheme(command.theme); this.preferences.update({ theme: command.theme }); }
        else { setForceDarkPages(command.enabled); this.preferences.update({ forceDarkPages: command.enabled }); }
        break;
      case 'app-update-check': case 'app-update-checks': case 'app-update-restart': case 'app-update-rollback': case 'app-update-return': {
        const updater = this.windows.appUpdater;
        // Only from the open About panel of the normal window; the updater also checks its own state.
        if (!updater || this.profile.kind !== 'normal' || this.openPanel() !== 'about') throw new Error('Open About VOID HORIZON first');
        if (command.action === 'app-update-check') void updater.check();
        else if (command.action === 'app-update-checks') updater.setChecks(command.enabled);
        else if (command.action === 'app-update-restart') await updater.restart();
        else if (command.action === 'app-update-rollback') await updater.rollback();
        else await updater.returnToNewer();
        break;
      }
      case 'share-copy': await this.share(command.id, command.variant); break;
      case 'downloads-panel': this.setPanel(command.open, 'downloads'); break;
      case 'bookmarks-panel': this.folderNotice = ''; this.setPanel(command.open, 'bookmarks'); break;
      case 'history-panel': this.setPanel(command.open, 'history'); break;
      case 'bookmark-folder-create': case 'bookmark-folder-rename': case 'bookmark-folder-remove': case 'bookmark-move': case 'bookmark-export': {
        const store = this.requireLibrary().bookmarks;
        if (this.openPanel() !== 'bookmarks' || this.closing || this.window.isDestroyed()) throw new Error('Open Bookmarks first');
        if (command.action === 'bookmark-folder-create' || command.action === 'bookmark-folder-rename') {
          // BUG-124: a refused name is the owner's typing, not a bad command; explain it in the panel.
          try {
            if (command.action === 'bookmark-folder-create') store.createFolder(command.name);
            else store.renameFolder(command.id, command.name);
            this.folderNotice = '';
          } catch (error: unknown) {
            this.folderNotice = `${error instanceof Error ? error.message : 'The folder name was refused'}. Nothing was changed.`;
          }
        }
        else if (command.action === 'bookmark-folder-remove') store.removeFolder(command.id);
        else if (command.action === 'bookmark-move') store.move(command.id, command.folderId);
        else this.bookmarkExporter!.choose();
        break;
      }
      case 'bookmark-import-choose':
        this.requireLibrary(); this.setPanel(true, 'bookmarks'); this.bookmarkImporter!.choose(); break;
      case 'bookmark-import-cancel': this.requireLibrary(); this.bookmarkImporter!.cancel(); break;
      case 'bookmark-import-confirm':
        this.requireLibrary();
        if (this.openPanel() !== 'bookmarks') throw new Error('Import preview is closed');
        this.bookmarkImporter!.confirm(command.token); break;
      case 'bookmark-toggle': {
        const target = this.tabs.all.find((item) => item.id === command.id);
        if (!target) throw new Error('Tab does not belong to this window');
        // The URL and title come from the tab itself, never from the UI.
        this.requireLibrary().bookmarks.toggle(target.contents.getURL(), target.contents.getTitle());
        break;
      }
      case 'bookmark-remove': this.requireLibrary().bookmarks.remove(command.id); break;
      case 'history-remove': this.requireLibrary().history.remove(command.id); break;
      case 'history-clear': this.requireLibrary().history.clear(); break;
      case 'history-search': this.historyQuery = command.query; break;
      case 'bookmark-open': case 'history-open': {
        const library = this.requireLibrary();
        const entry = command.action === 'bookmark-open' ? library.bookmarks.find(command.id) : library.history.find(command.id);
        if (!entry) throw new Error('Unknown entry');
        // Bookmarks open beside the current page (owner request); an untouched new tab is reused.
        const active = this.tabs.active;
        if (command.action === 'bookmark-open' && (!active || !isFreshTab(active))) await this.command({ action: 'new-tab' });
        // Same path as the address bar: HTTPS preference, policy and Shield apply unchanged.
        return this.command({ action: 'navigate', input: entry.url });
      }
      case 'download-pause': this.profile.downloads.pause(this.downloadOwner, command.id); break;
      case 'download-resume': this.profile.downloads.resume(this.downloadOwner, command.id); break;
      case 'download-clear-finished':
        if (this.openPanel() !== 'downloads') throw new Error('Open Downloads first');
        this.profile.downloads.clearFinished(this.downloadOwner); break;
      case 'download-cancel': this.profile.downloads.cancel(this.downloadOwner, command.id); break;
      case 'download-retry':
        if (!tab) throw new Error('Retry needs a tab');
        this.profile.downloads.retry(this.downloadOwner, command.id, tab.contents); break;
      case 'download-reveal': await this.profile.downloads.reveal(this.downloadOwner, command.id); break;
      case 'download-open':
        if (this.openPanel() !== 'downloads' || this.closing || this.window.isDestroyed()) throw new Error('Open Downloads first');
        await this.profile.downloads.open(this.downloadOwner, command.id); break;
      case 'download-save-again':
        if (this.openPanel() !== 'downloads' || this.closing || this.window.isDestroyed()) throw new Error('Open Downloads first');
        this.profile.downloads.saveAgain(this.downloadOwner, command.id); break;
      case 'download-folder-choose': case 'download-folder-reset':
        if (this.openPanel() !== 'downloads' || this.closing || this.window.isDestroyed()) throw new Error('Open Downloads first');
        if (command.action === 'download-folder-choose')
          this.profile.downloads.chooseFolder(this.downloadOwner, (downloadFolder) => { this.preferences?.update({ downloadFolder }); });
        else { this.profile.downloads.resetFolder(this.downloadOwner); this.preferences?.update({ downloadFolder: null }); }
        break;
      case 'page-print': {
        const target = this.tabs.all.find((item) => item.id === command.id);
        if (!target || target.restorePending || isFreshTab(target)) throw new Error('No page is open in this tab');
        const document = this.viewerDocument(target);
        if (document && document.status !== 'ready') throw new Error('The document has not been received yet');
        await this.printPage(target); break;
      }
      case 'viewer-download': case 'viewer-open': case 'viewer-print': case 'viewer-source': case 'viewer-images': {
        const target = this.tabs.all.find((item) => item.id === command.id);
        const document = target ? this.viewerDocument(target) : undefined;
        if (!target) throw new Error('No document is open in this tab');
        if (!document) {
          if (!pdfFrame(target.contents) || command.action !== 'viewer-download' && command.action !== 'viewer-print')
            throw new Error('No document is open in this tab');
          if (command.action === 'viewer-download') {
            await ensurePdfExport(target.contents);
          }
          await pdfAction(target.contents, command.action === 'viewer-print' ? 'print' : 'download');
          break;
        }
        if (document.status !== 'ready') throw new Error('The document has not been received yet');
        if (command.action === 'viewer-source') {
          if (document.choice.kind !== 'markdown') throw new Error('Only Markdown has a source view');
          document.sourceView = !document.sourceView; target.contents.reload(); break;
        }
        if (command.action === 'viewer-images') {
          if (document.remoteImages === 0 || document.imagesAllowed) throw new Error('This document has no blocked images');
          // One explicit choice per document; requests still pass Shield in this tab's session.
          document.imagesAllowed = true; target.contents.reload(); break;
        }
        if (command.action === 'viewer-print') await this.printPage(target);
        else await this.saveViewerCopy(target, document, command.action === 'viewer-open');
        break;
      }
      case 'download-ask':
        // Applies to downloads that start from now on; only the normal profile saves the choice.
        this.profile.downloads.setAskWhereToSave(command.enabled); this.preferences?.update({ askDownloadDestination: command.enabled }); break;
    }
    this.publish();
    return this.state();
  }

  /** Re-send state after a change outside this window (list updates). */
  refresh(): void { this.publish(); }

  private publish(): void {
    this.editing.refresh();
    if (this.window.isDestroyed()) return;
    if (this.tabs.fullscreen.pageId !== undefined) this.setPanel(false);
    this.layoutUi();
    this.pageTools.sync(this.tabs.all, this.tabs.active?.id);
    // Browser-created component only. No website bridge or repeated page injection.
    for (const tab of this.tabs.all) if (!this.viewerDocument(tab) && pdfFrame(tab.contents))
      void ensurePdfExport(tab.contents).catch(() => undefined);
    this.saveTabs();
    for (const id of this.messages.keys()) if (!this.tabs.all.some((tab) => tab.id === id)) this.messages.delete(id);
    for (const id of this.httpOffers.keys()) if (!this.tabs.has(id)) this.httpOffers.delete(id);
    for (const id of this.blocked.keys()) if (!this.tabs.has(id)) this.blocked.delete(id);
    // A closed tab's document is deleted from the cache with it.
    for (const [id, token] of this.viewerTabs) if (!this.tabs.has(id)) { this.viewerTabs.delete(id); this.profile.viewer.remove(token); }
    this.library?.history.retainTabs(new Set(this.tabs.all.map((tab) => tab.id)));
    if (!this.ui.webContents.isDestroyed() && this.ui.webContents.getURL() === UI_URL)
      this.ui.webContents.send(STATE_CHANNEL, this.state());
  }

  /** A validated viewable download. One grant opens one view; its bytes go to the profile's viewer cache. */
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
      document = this.profile.viewer.claim(item, { choice, name, source: page ? pageSource(url) : downloadSource(url), sourceUrl: page ? '' : url, initiator: downloadSource(item.getInitiatorOrigin()) }, () => this.schedulePublish());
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

  /** A download of a viewer document (the built-in PDF viewer's own Save): save the cached copy instead. */
  private viewerSave(item: DownloadItem, contents: WebContents): boolean {
    const token = viewerToken(item.getURL());
    if (token === undefined) return false;
    const tab = this.tabs.all.find((candidate) => candidate.contents === contents);
    const document = tab ? this.viewerDocument(tab) : undefined;
    if (tab && document?.token === token && document.status === 'ready')
      void this.saveViewerCopy(tab, document, false).then(() => this.publish(), () => this.publish());
    return true;
  }

  /** The document shown in `tab`: its own viewer URL, or the blank page before that first commit. */
  private viewerDocument(tab: Tab): ViewerDocument | undefined {
    const document = this.profile.viewer.find(this.viewerTabs.get(tab.id));
    if (!document || tab.contents.isDestroyed()) return undefined;
    const url = tab.contents.getURL();
    return viewerToken(url) === document.token || url === '' || url === 'about:blank' ? document : undefined;
  }

  /** PDFium titles an untitled PDF after the URL's last segment, which for a viewer tab is the cache token. */
  private tabTitle(tab: Tab): string {
    const title = tab.contents.getTitle().slice(0, 512);
    const url = tab.contents.getURL();
    const token = viewerToken(url);
    const document = token === undefined ? undefined : this.viewerDocument(tab);
    return document && (title === '' || title === url || title === token) ? document.name : title;
  }

  private viewerState(tab: Tab): ViewerTabState | null {
    const document = this.viewerDocument(tab);
    return document ? {
      name: document.name, format: document.choice.format, unsupported: document.choice.kind === 'unsupported',
      source: document.source, status: document.status, received: document.received, total: document.total,
      sourceView: document.choice.kind === 'markdown' ? document.sourceView : null,
      remoteImages: document.remoteImages, imagesLoaded: document.imagesAllowed,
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
      downloads.recordSavedCopy(this.downloadOwner, saved.path, { source: document.source, initiator: document.initiator, detail: marking.trim() });
      if (!open) { this.messages.set(tab.id, `Saved a copy to ${saved.path}.${marking}`); return; }
      const failure = await shell.openPath(saved.path);
      if (this.tabs.has(tab.id)) this.messages.set(tab.id, failure
        ? `Saved a copy to ${saved.path}, but Windows could not open it: ${failure}${marking}`
        : `Saved a copy to ${saved.path} and asked Windows to open it.${marking}`);
    } catch (error: unknown) {
      if (this.tabs.has(tab.id)) this.messages.set(tab.id, `${error instanceof Error ? error.message : 'Save failed.'} The document stays open; nothing else changed.`);
    } finally { this.viewerSaving = false; }
  }

  /** PDFs print through PDFium's own control, so an embedding HTML page is never printed instead. */
  private async printPage(tab: Tab): Promise<void> {
    if (pdfFrame(tab.contents)) { await pdfAction(tab.contents, 'print'); return; }
    if (this.viewerDocument(tab)?.choice.kind === 'pdf') throw new Error('The PDF is still loading.');
    tab.contents.print({ silent: false, printBackground: true }, (success) => {
      if (!this.tabs.has(tab.id) || this.window.isDestroyed()) return;
      this.messages.set(tab.id, success ? 'Print job sent.' : 'Printing was cancelled or could not complete.');
      this.publish();
    });
  }

  /** What the tab shares: its web address (or a document's web source, or a saved tab's URL). */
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
    const text = variant === 'title' ? `${target.title ? `${target.title}\n` : ''}${target.url}` : clean ?? target.url;
    await clipboard.writeText(text);
    this.shareNotice = variant === 'clean' ? 'Clean link copied.' : variant === 'title' ? 'Title and link copied.' : 'Link copied.';
  }

  /** BUG-146: where this window is (restored bounds) and whether it is maximized. */
  get placement(): Placement { this.samplePlacement(); return this.lastPlacement; }

  private samplePlacement(): void {
    // Minimized and fullscreen windows report bounds that are not where the window returns to; keep the last real ones.
    if (this.window.isDestroyed() || this.window.isMinimized() || this.window.isFullScreen()) return;
    this.lastPlacement = { bounds: this.window.getNormalBounds(), maximized: this.window.isMaximized() };
  }

  private layoutUi(): void {
    // BUG-132: a minimized window reports 0x0 content bounds; the view keeps its size until restore.
    if (this.window.isDestroyed() || this.window.isMinimized()) return;
    const { width, height } = this.window.getContentBounds();
    this.ui.setBounds({ x: 0, y: 0, width, height: this.tabs.fullscreen.pageId === undefined ? height : FULLSCREEN_STRIP_HEIGHT });
  }

  private saveTabs(): void {
    if (!this.savedSession || this.initializing || this.closing || !this.tabs) return;
    const all = this.tabs.all.filter((tab) => !tab.contents.isDestroyed());
    this.savedSession.update(all.map((tab) => {
      // A document view returns as its web source, fetched again only if the owner opens it.
      const document = this.viewerDocument(tab);
      return document ? { url: document.sourceUrl || 'about:blank', title: document.name } : {
        url: (tab.restore?.url ?? tab.contents.getURL()) || 'about:blank',
        title: tab.restore?.title ?? tab.contents.getTitle(),
      };
    }), Math.max(0, all.findIndex((tab) => tab.id === this.tabs.active?.id)));
  }

  /** BUG-094: a lost renderer is explained instead of leaving a silent blank tab. */
  private explainCrashes(contents: WebContents): void {
    const gone = (_event: Electron.Event, details: Electron.RenderProcessGoneDetails): void => {
      if (details.reason === 'clean-exit' || contents.isDestroyed()) return;
      this.messages.set(contents.id, `This page stopped working (${details.reason}). Press Reload (F5) to load it again.`);
      this.publish();
    };
    contents.on('render-process-gone', gone);
    contents.once('destroyed', () => contents.off('render-process-gone', gone));
  }

  /**
   * Page-menu "Open link in new tab" (owner request 2026-11-14): a background tab in this window's profile,
   * so Shield attaches before its first request. Its media waits for the user (Audio is King). No referrer.
   */
  private openLinkTab(url: string): void {
    const source = this.tabs.active;
    if (!source || this.closing || this.window.isDestroyed() || !isOpenableLink(url)) return;
    const tab = this.tabs.createTab(this.profile, { activate: false, quiet: true });
    // Chromium focuses a loading tab's new page widget, even hidden (measured on Electron 45.3.2). While this
    // tab is hidden, focus goes back to the page whose menu opened it, so keys never reach a tab the user
    // cannot see. A focus() inside Chromium's own focus notification does not take, so it waits one turn.
    const keep = (): void => {
      if (this.tabs.active === tab || !this.tabs.has(tab.id)) { tab.contents.off('focus', keep); return; }
      setImmediate(() => {
        if (this.tabs.active === source && !source.contents.isDestroyed() && !tab.contents.isDestroyed() && tab.contents.isFocused())
          source.contents.focus();
      });
    };
    tab.contents.on('focus', keep);
    void this.tabs.navigate(tab, url).catch((error: unknown) => {
      if (tab.contents.isDestroyed() || !this.tabs.all.includes(tab)) return;
      this.navigationError(tab.id, error, url);
    });
  }

  /**
   * Page-menu "Save link as..." (owner request 2026-12-17, as in Brave): the link's own tab downloads it, so
   * Shield and the download panel apply, and Windows' Save As dialog asks where to save it even when "Ask where
   * to save each file" is off. A viewable document is saved, not shown. No referrer, as for Download image.
   */
  private saveLinkAs(contents: WebContents, url: string): void {
    if (this.closing || this.window.isDestroyed() || contents.isDestroyed() || !this.tabs.has(contents.id) || !isSaveableLink(url)) return;
    try { this.profile.downloads.saveLinkAs(this.downloadOwner, contents, url); } catch (error: unknown) {
      this.messages.set(contents.id, error instanceof Error ? error.message : 'Save link as could not start.');
      this.publish();
    }
  }

  /** Page-menu "Open link in private window": a new private window opens the link as its launch address. */
  private openLinkPrivate(url: string): void {
    const source = this.tabs.active;
    if (!this.windows.openPrivate || this.closing || this.window.isDestroyed() || !isOpenableLink(url)) return;
    void this.windows.openPrivate(url).catch((error: unknown) => {
      if (!source || this.window.isDestroyed() || !this.tabs.has(source.id)) return;
      this.messages.set(source.id, error instanceof Error ? error.message : 'Private window could not open.');
      this.publish();
    });
  }

  private navigationError(id: number, error: unknown, url?: string): void {
    const code = (error as { code?: string }).code ?? '';
    if (this.window.isDestroyed() || !this.tabs.has(id) || code === 'ERR_ABORTED') return;
    // BUG-136: an HTTP-only router or other local device. Offer HTTP; never switch on our own.
    const failed = url ?? (error as { url?: unknown }).url;
    const offer = typeof failed === 'string' ? httpFallbackFor(failed, code) : undefined;
    if (offer) {
      this.httpOffers.set(id, offer);
      this.messages.set(id, `${new URL(offer).host} did not answer over HTTPS (${code}). Routers and other local devices often use HTTP only.`);
    } else {
      this.httpOffers.delete(id);
      this.messages.set(id, 'Page could not load. Check the address or connection; HTTPS errors require explicit action.');
    }
    this.publish();
  }

  /** BUG-136: an HTTP offer belongs to the load that failed; any later page load in the tab withdraws it. */
  private forgetHttpOffer(contents: WebContents): void {
    const start = (details: { isMainFrame: boolean; isSameDocument: boolean }): void => {
      if (details.isMainFrame && !details.isSameDocument && this.httpOffers.delete(contents.id)) this.messages.delete(contents.id);
    };
    contents.on('did-start-navigation', start);
    contents.once('destroyed', () => contents.off('did-start-navigation', start));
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
    if (this.openPanel() === 'shield' && this.inspector.observe(event, id)) this.schedulePublish();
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

  private requireLibrary(): Library {
    if (!this.library) throw new Error('Bookmarks and history are not available in this window');
    return this.library;
  }

  /** Panel lists are sent only while their panel is open; the star state always. */
  private libraryState(panel: PanelKind | undefined): LibraryState {
    const library = this.library;
    if (!library) return { available: false, bookmarked: false, bookmarks: [], bookmarkCount: 0, folders: [], bookmarkExport: null, folderNotice: '', history: [], historyQuery: '', historyTotal: 0, saved: false, bookmarksSaved: false, historySaved: false, notice: '' };
    const url = this.tabs.active ? libraryUrl(this.tabs.active.contents.getURL()) : undefined;
    return {
      available: true, bookmarked: url !== undefined && library.bookmarks.has(url),
      bookmarks: panel === 'bookmarks' ? library.bookmarks.list().map((item) => ({ id: item.id, url: item.url, title: item.title, time: item.addedAt, ...(item.folderId !== undefined ? { folderId: item.folderId } : {}) })) : [],
      bookmarkCount: library.bookmarks.size,
      folders: panel === 'bookmarks' ? library.bookmarks.listFolders() : [],
      bookmarkExport: this.bookmarkExporter?.state() ?? null,
      folderNotice: this.folderNotice,
      history: panel === 'history' ? library.history.search(this.historyQuery, 200).map((item) => ({ id: item.id, url: item.url, title: item.title, time: item.visitedAt })) : [],
      historyQuery: this.historyQuery, historyTotal: library.history.size,
      saved: library.bookmarks.persistent && library.history.persistent,
      bookmarksSaved: library.bookmarks.persistent, historySaved: library.history.persistent,
      notice: [library.bookmarks.notice, library.history.notice].filter(Boolean).join(' '),
    };
  }

  /** BUG-139: one chooser per window, and only for the active tab that asked. */
  private showSerial(request: SerialRequest): boolean {
    if (this.closing || this.window.isDestroyed() || this.serialRequest?.open || request.contents !== this.tabs.active?.contents) return false;
    this.serialRequest = request;
    this.setPanel(true, 'serial');
    this.publish(); return true;
  }
  /** The request ended elsewhere (navigation, crash, closed tab): close its chooser. */
  private serialSettled(request: SerialRequest): void {
    if (request !== this.serialRequest) return;
    this.serialRequest = undefined;
    if (this.panel === 'serial') this.setPanel(false);
    this.schedulePublish();
  }
  private cancelSerial(): void {
    const request = this.serialRequest; this.serialRequest = undefined; request?.cancel();
  }

  private openPanel(): PanelKind | undefined {
    if (this.window.isDestroyed()) { this.panel = undefined; this.inspector.close(); return undefined; }
    // A popup or new tab view added on top hides the panel; report what is actually visible.
    if (this.panel !== undefined && this.window.contentView.children.at(-1) !== this.ui) {
      if (this.panel === 'bookmarks') this.bookmarkImporter?.cancel(false);
      if (this.panel === 'serial') this.cancelSerial();
      this.inspector.close(); this.panel = undefined;
    }
    return this.panel;
  }

  /** Panels are drawn by the trusted UI, so the UI view is raised above website views while one is open. */
  private setPanel(open: boolean, kind: PanelKind = 'shield'): void {
    if (this.window.isDestroyed()) return;
    if (open) this.tabs.fullscreen.exitPage();
    const next = open ? kind : undefined;
    if (this.openPanel() === next) return;
    if (this.panel === 'bookmarks' && next !== 'bookmarks') this.bookmarkImporter?.cancel(false);
    if (this.panel === 'page-tools') this.pageTools.cancel();
    if (this.panel === 'serial' && next !== 'serial') this.cancelSerial();
    if (next !== 'shield') this.inspector.close();
    this.panel = next;
    if (open) {
      this.window.contentView.addChildView(this.ui);
      this.ui.webContents.focus();
    } else {
      this.window.contentView.addChildView(this.ui, 0);
    }
  }

  /** Is the trusted UI's address field focused? A fixed script; no page input is evaluated. */
  private async addressFocused(): Promise<boolean> {
    if (this.ui.webContents.isDestroyed()) return false;
    return await this.ui.webContents.executeJavaScript("document.activeElement?.id === 'address'") === true;
  }

  /**
   * Address bar Paste and go: the UI puts the text in the field and submits it like Enter, so the same
   * address parsing (HTTPS, search, .onion/.i2p refusal) and draft handling apply.
   */
  private pasteAndGo(text: string): void {
    if (this.closing || this.window.isDestroyed() || this.ui.webContents.isDestroyed()) return;
    if (text.length > ADDRESS_INPUT_LIMIT) {
      const tab = this.tabs.active;
      if (tab) { this.messages.set(tab.id, 'The copied text is too long for the address bar.'); this.publish(); }
      return;
    }
    this.ui.webContents.send(PASTE_AND_GO_CHANNEL, text);
  }

  private focusAddress(): void {
    this.tabs.fullscreen.exitPage();
    this.ui.webContents.focus();
    // Only the fixed trusted UI receives this fixed script; no page input is evaluated.
    void this.ui.webContents.executeJavaScript("document.getElementById('address').focus(); document.getElementById('address').select();").catch(() => undefined);
  }

  private shortcut(input: Input, fromUi = false): boolean {
    if (input.type !== 'keyDown') return false;
    const key = input.key.toLowerCase();
    if (key === 'f11' && !input.control && !input.alt && !input.meta) { this.setPanel(false); this.tabs.fullscreen.toggleWindow(); return true; }
    if (key === 'escape' && this.tabs.fullscreen.escape()) return true;
    const ctrl = input.control && !input.alt && !input.meta;
    let command: BrowserCommand | undefined;
    if (ctrl && key === 'f') {
      void this.command({ action: 'page-tools-panel', open: true }).then(() => {
        void this.ui.webContents.executeJavaScript("document.getElementById('page-find').focus(); document.getElementById('page-find').select();").catch(() => undefined);
      }); return true;
    }
    if (key === 'f3' || ctrl && key === 'g') {
      const wasOpen = this.openPanel() === 'page-tools';
      this.setPanel(true, 'page-tools');
      const tab = this.tabs.active;
      if (this.pageTools.available(tab)) this.pageTools.next(tab, !input.shift);
      this.publish();
      if (!wasOpen) this.ui.webContents.focus();
      return true;
    }
    if (ctrl && ['+', '=', '-', '0', 'add', 'subtract'].includes(key)) {
      const tab = this.tabs.active;
      if (this.pageTools.available(tab)) this.pageTools.zoom(tab, key === '0' ? 'reset' : key === '-' || key === 'subtract' ? 'out' : 'in');
      this.publish(); return true;
    }
    if (key === 'f6' && !input.control && !input.alt && !input.meta || ctrl && key === 'l' || input.alt && key === 'd') { this.setPanel(false); this.publish(); this.focusAddress(); return true; }
    if (ctrl && key === 'p' && this.tabs.active) command = { action: 'page-print', id: this.tabs.active.id };
    else if (ctrl && input.shift && key === 'n') command = { action: 'new-private-window' };
    else if (ctrl && key === 'j') command = { action: 'downloads-panel', open: this.openPanel() !== 'downloads' };
    else if (ctrl && key === 'h') command = { action: 'history-panel', open: this.openPanel() !== 'history' };
    else if (ctrl && input.shift && key === 'o') command = { action: 'bookmarks-panel', open: this.openPanel() !== 'bookmarks' };
    else if (ctrl && key === 'd' && this.library && this.tabs.active) command = { action: 'bookmark-toggle', id: this.tabs.active.id };
    else if (ctrl && input.shift && key === 't') command = { action: 'reopen-closed-tab' };
    else if (ctrl && key === 't') command = { action: 'new-tab' };
    else if (ctrl && key === 'w' && this.tabs.active) command = { action: 'close', id: this.tabs.active.id };
    else if (key === 'f5' || ctrl && key === 'r') command = { action: 'reload' };
    else if (input.alt && key === 'arrowleft') command = { action: 'back' };
    else if (input.alt && key === 'arrowright') command = { action: 'forward' };
    // The trusted UI handles its own Escape so an address edit is discarded before loading stops.
    else if (key === 'escape' && !fromUi && this.tabs.active?.contents.isLoading()) command = { action: 'stop' };
    // Owner request 2026-12-07: move the selected tab one place, as in Brave and Chrome. At an end it stays.
    else if (ctrl && input.shift && (key === 'pageup' || key === 'pagedown') && this.tabs.active) {
      const all = this.tabs.all;
      const index = all.indexOf(this.tabs.active) + (key === 'pageup' ? -1 : 1);
      if (index < 0 || index >= all.length) return true;
      command = { action: 'move-tab', id: this.tabs.active.id, index };
    }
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
