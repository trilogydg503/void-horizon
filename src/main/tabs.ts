import { dialog, WebContentsView, type Input, type BaseWindow, type WebContents } from 'electron';
import {
  isAllowedPopupTarget,
  isAllowedSubframeNavigation,
  isAllowedTopLevelNavigation,
  isPdfViewerFrame,
  isPdfStreamNavigation,
  isSameOriginBlob,
  isWebUrl,
} from './navigation-policy';
import { isProtectedProfile, type BrowsingProfile } from './profiles';
import { blobPopupCandidate, guardBlobPopup } from './blob-popup';
import type { SavedTab } from './session-restore';
import { attachFrameCosmetics } from './shield/frame-cosmetics';
import { attachSignInIdentity } from './user-agent';
import { attachForceDark } from './appearance';
import { FullscreenController, FULLSCREEN_STRIP_HEIGHT } from './fullscreen';

/** webPreferences for every untrusted website view. Never weakened for compatibility. */
export const WEBSITE_WEB_PREFERENCES = {
  nodeIntegration: false,
  nodeIntegrationInSubFrames: false,
  nodeIntegrationInWorker: false,
  contextIsolation: true,
  sandbox: true,
  webSecurity: true,
  allowRunningInsecureContent: false,
  experimentalFeatures: false,
  webviewTag: false,
  navigateOnDragDrop: false,
  safeDialogs: true,
  // Electron 44: avoid the default per-origin zoom shared by other tabs.
  zoomMode: 'isolated',
  // FullscreenController coordinates native state instead of Chromium resizing the owner.
  disableHtmlFullscreenWindowResize: true,
} as const satisfies Electron.WebPreferences;

/** How long a real input event lets the page open one popup (Chromium uses ~5 s). */
const USER_ACTIVATION_MS = 5000;
/** A generated export can take a while to start; each grant still opens one document view. */
const VIEWER_GRANT_MS = 30000;
const ACTIVATING_INPUT = new Set<string>(['mouseDown', 'keyDown', 'rawKeyDown', 'touchStart', 'gestureTap']);
const POPUP_LOG_LIMIT = 100;

const websiteContents = new WeakSet<WebContents>();

/** A tab nothing has been loaded into yet: its view stays hidden so the new-tab surface shows. */
export function isFreshTab(tab: Tab): boolean {
  const url = tab.contents.getURL();
  return tab.restore === undefined && tab.openerId === undefined && !tab.contents.isLoading() && (url === '' || url === 'about:blank');
}

/** Nothing to keep: no committed page besides about:blank (a navigation that became a download). */
export function isBlankTab(tab: Tab): boolean {
  const url = tab.contents.getURL();
  return tab.restore === undefined && (url === '' || url === 'about:blank') && tab.contents.navigationHistory.length() <= 1;
}

/** True only for website tab contents created by a TabManager. */
export function isWebsiteTab(contents: WebContents): boolean {
  return websiteContents.has(contents);
}

export interface Tab {
  readonly id: number;
  readonly profile: BrowsingProfile;
  readonly view: WebContentsView;
  readonly contents: WebContents;
  readonly openerId: number | undefined;
  lastUserActivation: number;
  /** Address-bar/restore navigation or gesture-admitted popup: may open one document view. */
  viewerGrant: number;
  /** The URL that navigation requested; only a download starting there may use the grant. */
  viewerGrantUrl: string;
  restore: SavedTab | undefined;
  restorePending: boolean;
  /**
   * BUG-141: set on a pop-up until it commits its first web page. Its navigations and redirects meet the
   * lists' `$popup` rules, judged against the opener's page. `approved` is the target already judged at open.
   */
  popupGuard: { readonly openerId: number; readonly openerUrl: string; approved: string | undefined } | undefined;
}

export interface PopupDecision {
  readonly openerId: number;
  readonly url: string;
  readonly disposition: string;
  readonly allowed: boolean;
  readonly reason: 'user-activation' | 'no-user-activation' | 'scheme' | 'shield';
  readonly time: number;
}

export class TabManager {
  readonly fullscreen: FullscreenController;
  private readonly tabs = new Map<number, Tab>();
  private readonly pendingCloses = new Map<number, Promise<void>>();
  private readonly pendingBlobPopups = new Set<WebContents>();
  private activeId: number | undefined;
  private closingAll = false;
  private readonly popupDecisions: PopupDecision[] = [];
  private readonly onResize = (): void => this.layout();

  constructor(private readonly window: BaseWindow, private readonly options: {
    topInset?: number; onChange?: () => void; onInput?: (input: Input) => boolean; onContents?: (contents: WebContents) => void;
    onVisit?: (tab: Tab, url: string) => void; onTitle?: (tab: Tab, title: string) => void;
    onNavigationError?: (tab: Tab, error: unknown) => void;
    onClosed?: (saved: SavedTab) => void;
    /** True only while `tab` shows a document-viewer PDF: its built-in viewer frames may load. */
    allowPdfViewer?: (tab: Tab) => boolean;
  } = {}) {
    this.fullscreen = new FullscreenController(window, () => this.activeId, () => { this.layout(); this.options.onChange?.(); });
    window.on('resize', this.onResize);
    // BUG-132: restoring from minimized raises no resize, so a tab activated meanwhile is sized here.
    window.on('restore', this.onResize);
    window.on('maximize', this.onResize);
  }

  get all(): readonly Tab[] {
    return [...this.tabs.values()];
  }

  has(id: number): boolean {
    return this.tabs.has(id);
  }

  get active(): Tab | undefined {
    return this.activeId === undefined ? undefined : this.tabs.get(this.activeId);
  }

  get popupLog(): readonly PopupDecision[] {
    return this.popupDecisions;
  }

  /**
   * Create an empty tab in a protected profile. Navigate it with `navigate`. A `quiet` tab (a link opened
   * in the background) holds audible autoplay until the user acts in it, like a restored tab (Audio is King).
   */
  createTab(profile: BrowsingProfile, { activate = true, restore, quiet = false }: { activate?: boolean; restore?: SavedTab; quiet?: boolean } = {}): Tab {
    if (!isProtectedProfile(profile)) {
      throw new Error('Tabs may only use protected profiles');
    }
    const view = new WebContentsView({
      webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: profile.session,
        // After explicit opening, audible media needs activation (muted video is allowed).
        ...(restore || quiet ? { autoplayPolicy: 'document-user-activation-required' as const } : {}),
      },
    });
    const tab = this.adopt(profile, view, undefined);
    tab.restore = restore; tab.restorePending = restore !== undefined;
    if (activate) {
      this.activate(tab.id);
    }
    return tab;
  }

  /** Browser-initiated navigation (address bar, restore). Applies the same scheme policy as page navigations. */
  async navigate(tab: Tab, url: string, restoring = false): Promise<void> {
    if (!isAllowedTopLevelNavigation(url)) {
      throw new Error(`Blocked navigation to unsupported scheme: ${url}`);
    }
    if (!restoring) { tab.restore = undefined; tab.restorePending = false; }
    // Only a web address can turn into a download; about:blank (startup, new tab) grants nothing.
    if (isWebUrl(url)) { tab.viewerGrant = Date.now(); tab.viewerGrantUrl = url; }
    await tab.contents.loadURL(url);
  }

  /**
   * Spend one grant on a document view: a page gesture, or the navigation/popup grant when
   * this download starts at the URL that navigation requested (`firstUrl`, its URL chain start).
   */
  consumeViewerGrant(tab: Tab, firstUrl: string): boolean {
    const now = Date.now();
    if (now - tab.lastUserActivation <= VIEWER_GRANT_MS) { tab.lastUserActivation = 0; return true; }
    if (now - tab.viewerGrant <= VIEWER_GRANT_MS && tab.viewerGrantUrl === firstUrl) { tab.viewerGrant = 0; return true; }
    return false;
  }

  activate(id: number, openSaved = true): void {
    if (!this.tabs.has(id)) {
      return;
    }
    this.fullscreen.activate(id);
    this.activeId = id;
    const tab = this.tabs.get(id)!;
    if (openSaved && tab.restorePending && tab.restore) {
      tab.restorePending = false;
      void this.navigate(tab, tab.restore.url, true).catch((error: unknown) => this.options.onNavigationError?.(tab, error));
    }
    this.layout();
    if (this.active && !this.active.restorePending && !isFreshTab(this.active)) this.active.contents.focus();
    this.options.onChange?.();
  }

  /**
   * Rearrange (owner request 2026-12-07): tab `id` ends up at `index` in `all`. Nothing loads, gains focus or
   * becomes active, and views keep their stacking. Saved tabs, Ctrl+1-9 and Ctrl+Tab follow this order.
   */
  move(id: number, index: number): boolean {
    const order = [...this.tabs.keys()];
    const from = order.indexOf(id);
    if (from < 0) throw new Error('Tab does not belong to this window');
    if (!Number.isSafeInteger(index) || index < 0 || index >= order.length) throw new Error('Tab position is out of range');
    if (from === index) return false;
    order.splice(from, 1); order.splice(index, 0, id);
    const tabs = order.map((key) => this.tabs.get(key)!);
    this.tabs.clear();
    for (const tab of tabs) this.tabs.set(tab.id, tab);
    this.options.onChange?.();
    return true;
  }

  /** Resolve after destruction or Chromium has completed the user's Stay response. */
  closeTab(id: number): Promise<void> {
    const pending = this.pendingCloses.get(id);
    if (pending) return pending;
    const tab = this.tabs.get(id);
    if (!tab || tab.contents.isDestroyed()) return Promise.resolve();
    this.fullscreen.exitFor(id);
    // will-prevent-unload runs BEFORE the renderer replies to the dialog. Resolving
    // there lets a second close join the first cancellation and never finish.
    // Electron 45.2.2 retains this internal marker after Chromium's response;
    // its interactive veto is in C++ (reviewed 2026-11-04 against the v45.2.2 tag). It is
    // intentionally isolated here and must be reverified on every runtime upgrade.
    const lifecycle: NodeJS.EventEmitter = tab.contents;
    let stayCompletion: NodeJS.Immediate | undefined;
    let resolveClose!: () => void;
    let rejectClose!: (error: unknown) => void;
    const completion = new Promise<void>((resolve, reject) => { resolveClose = resolve; rejectClose = reject; });
    const detach = (): void => {
      clearImmediate(stayCompletion);
      lifecycle.off('destroyed', finish);
      lifecycle.off('-before-unload-fired', onBeforeUnload);
      this.pendingCloses.delete(id);
    };
    const saved = { url: tab.restore?.url ?? tab.contents.getURL(), title: tab.restore?.title ?? tab.contents.getTitle() };
    const finish = (): void => {
      detach();
      if (tab.contents.isDestroyed() && !this.closingAll) this.options.onClosed?.(saved);
      resolveClose();
    };
    const onBeforeUnload = (_event: Electron.Event, proceed: boolean): void => {
      // Leave still waits for actual destruction. Stay yields out of Chromium's
      // callback stack before another close can dispatch; no timeout/forced close.
      if (proceed === false && !stayCompletion) stayCompletion = setImmediate(finish);
    };
    this.pendingCloses.set(id, completion);
    lifecycle.once('destroyed', finish);
    lifecycle.on('-before-unload-fired', onBeforeUnload);
    try { tab.contents.close({ waitForBeforeUnload: true }); }
    catch (error: unknown) { detach(); rejectClose(error); }
    return completion;
  }

  async closeAll(): Promise<void> {
    this.closingAll = true;
    try { await Promise.all([...this.tabs.keys()].map((id) => this.closeTab(id))); }
    finally { this.closingAll = false; }
  }

  dispose(): void {
    this.window.off('resize', this.onResize);
    this.window.off('restore', this.onResize);
    this.window.off('maximize', this.onResize);
    this.fullscreen.dispose();
    for (const tab of this.all) if (!tab.contents.isDestroyed()) tab.contents.close();
  }

  private adopt(profile: BrowsingProfile, view: WebContentsView, openerId: number | undefined): Tab {
    const contents = view.webContents;
    const tab: Tab = { id: contents.id, profile, view, contents, openerId, lastUserActivation: 0, viewerGrant: 0, viewerGrantUrl: '', restore: undefined, restorePending: false, popupGuard: undefined };
    websiteContents.add(contents);
    attachFrameCosmetics(contents);
    attachSignInIdentity(contents); // BUG-129
    attachForceDark(contents); // Appearance: website tabs and popups, before their first navigation
    profile.permissions.track(contents);
    this.tabs.set(tab.id, tab);
    this.options.onContents?.(contents);

    contents.on('before-input-event', (event, input) => { if (this.options.onInput?.(input)) event.preventDefault(); });
    const changed = (): void => { this.layout(); this.options.onChange?.(); };
    contents.on('did-start-loading', changed);
    contents.on('did-stop-loading', changed);
    contents.on('did-frame-finish-load', changed);
    // BUG-110: Electron 45 can resolve loadURL before a subsequent load fails.
    // Native failure events also cover page links and history navigations.
    contents.on('did-fail-load', (_event, code, description, url, isMainFrame) => {
      if (isMainFrame && code !== -3 && this.tabs.get(tab.id) === tab) {
        this.options.onNavigationError?.(tab, Object.assign(new Error(description), { code: description, url }));
      }
    });
    // A navigation/popup grant covers only that navigation becoming a download, not the page it commits.
    contents.on('did-navigate', (_event, url) => {
      tab.restore = undefined; tab.restorePending = false;
      if (url !== '' && url !== 'about:blank') tab.popupGuard = undefined;
      if (!(url === 'about:blank' && tab.openerId !== undefined && tab.viewerGrantUrl === 'about:blank')) tab.viewerGrant = 0;
      changed();
    });
    contents.on('did-navigate-in-page', changed);
    contents.on('page-title-updated', changed);
    contents.on('audio-state-changed', changed);
    // Committed top-level navigations only; subframes and failed loads are not visits.
    contents.on('did-navigate', (_event, url, code) => { if (code > 0) this.options.onVisit?.(tab, url); });
    contents.on('did-navigate-in-page', (_event, url, isMainFrame) => { if (isMainFrame) this.options.onVisit?.(tab, url); });
    contents.on('page-title-updated', (_event, title) => this.options.onTitle?.(tab, title));
    contents.on('will-prevent-unload', (event) => {
      const leave = dialog.showMessageBoxSync(this.window, {
        type: 'question', title: 'VOID HORIZON', message: 'Leave this page?',
        detail: 'Changes you made may not be saved.', buttons: ['Stay', 'Leave'], defaultId: 0, cancelId: 0,
      });
      if (leave === 1) event.preventDefault();
    });
    contents.setWindowOpenHandler((details) => this.handleWindowOpen(tab, details));
    contents.on('will-frame-navigate', (event) => {
      const origin = event.initiator?.origin ?? contents.mainFrame.origin;
      const allowed = event.isMainFrame
        ? isAllowedTopLevelNavigation(event.url) || isSameOriginBlob(event.url, origin)
        : isAllowedSubframeNavigation(event.url)
          || isPdfStreamNavigation(event.url, event.frame?.parent?.url)
          || isPdfStreamNavigation(event.url, event.initiator?.url)
          || (isPdfViewerFrame(event.url) && this.options.allowPdfViewer?.(tab) === true);
      if (!allowed) event.preventDefault();
      // BUG-141: a pop-up that has not committed a page yet meets `$popup` rules on each navigation.
      else if (event.isMainFrame && this.blockPopupNavigation(tab, event.url)) event.preventDefault();
      // A gesture-opened loading popup can later navigate to its document. Bind its
      // one existing grant to that navigation; do not create a grant for other tabs.
      else if (event.isMainFrame && tab.openerId !== undefined && isBlankTab(tab)
        && Date.now() - tab.viewerGrant <= VIEWER_GRANT_MS && tab.viewerGrantUrl === 'about:blank') {
        tab.viewerGrantUrl = event.url;
      }
    });
    contents.on('will-redirect', (event) => {
      if (event.isMainFrame && !isAllowedTopLevelNavigation(event.url) && !isSameOriginBlob(event.url, event.initiator?.origin ?? contents.mainFrame.origin)) {
        event.preventDefault();
      } else if (event.isMainFrame && this.blockPopupNavigation(tab, event.url)) {
        event.preventDefault(); // BUG-141: an ad hop redirecting a fresh pop-up.
      }
    });
    contents.on('input-event', (_event, input) => {
      if (ACTIVATING_INPUT.has(input.type)) {
        tab.lastUserActivation = Date.now();
      }
    });
    contents.once('destroyed', () => {
      if (this.tabs.get(tab.id) === tab) {
        if (!this.window.isDestroyed()) this.window.contentView.removeChildView(view);
        this.forget(tab.id);
      }
    });

    // Forget a destroyed tab before fullscreen cleanup can trigger native resize/publication.
    this.fullscreen.track(tab);
    view.setVisible(false);
    this.window.contentView.addChildView(view);
    this.options.onChange?.();
    return tab;
  }

  private handleWindowOpen(opener: Tab, details: Electron.HandlerDetails): Electron.WindowOpenHandlerResponse {
    const activated = Date.now() - opener.lastUserActivation <= USER_ACTIVATION_MS;
    // This checks only the candidate's scheme/web origin; the real initiating
    // frame is unavailable here and is validated before its first navigation.
    const blob = blobPopupCandidate(details.url);
    let reason: PopupDecision['reason'] = 'user-activation';
    if (!activated) {
      reason = 'no-user-activation';
    } else if ((!isAllowedPopupTarget(details.url) && !blob) || (blob && this.pendingBlobPopups.size >= 8)) {
      reason = 'scheme';
    } else if (isWebUrl(details.url) && opener.profile.pipeline.decidePopup(opener.id, opener.contents.getURL(), details.url)) {
      // BUG-141: the lists' `$popup` rules. Nothing is created and no request is sent. The gesture is
      // kept, so a real link the same click opens afterwards still meets the rules on its own.
      reason = 'shield';
    }
    const allowed = reason === 'user-activation';
    const record = (accepted: boolean): void => this.recordPopup({
      openerId: opener.id, url: details.url, disposition: details.disposition,
      allowed: accepted, reason: accepted ? 'user-activation' : allowed ? 'scheme' : reason, time: Date.now(),
    });
    if (!blob || !allowed) record(allowed);
    if (!allowed) {
      return { action: 'deny' };
    }
    // One gesture opens at most one popup.
    opener.lastUserActivation = 0;
    return {
      action: 'allow',
      outlivesOpener: true,
      overrideBrowserWindowOptions: { webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: opener.profile.session } },
      createWindow: (options) => {
        const guest = (options as { webContents?: WebContents }).webContents;
        if (!guest) throw new Error('Electron popup must supply its native contents');
        const adopt = (): void => {
          const view = new WebContentsView({ webContents: guest,
            webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: opener.profile.session } });
          const tab = this.adopt(opener.profile, view, opener.id);
          tab.viewerGrant = Date.now(); tab.viewerGrantUrl = details.url || 'about:blank';
          if (!blob) tab.popupGuard = { openerId: opener.id, openerUrl: opener.contents.getURL(), approved: isWebUrl(details.url) ? details.url : undefined };
          this.activate(tab.id);
        };
        if (blob) {
          this.pendingBlobPopups.add(guest);
          guardBlobPopup(guest, opener.contents, this.window, details.url, adopt, (accepted) => {
            this.pendingBlobPopups.delete(guest); record(accepted);
          });
        } else adopt();
        return guest;
      },
    };
  }

  /**
   * BUG-141: true when a guarded pop-up's navigation or redirect to `url` meets a `$popup` rule. The
   * caller cancels it before any request; the pop-up then closes and the opener tab comes back.
   */
  private blockPopupNavigation(tab: Tab, url: string): boolean {
    const guard = tab.popupGuard;
    if (guard === undefined || !isWebUrl(url)) return false;
    if (guard.approved === url) { guard.approved = undefined; return false; }
    if (!tab.profile.pipeline.decidePopup(guard.openerId, guard.openerUrl, url)) return false;
    tab.popupGuard = undefined;
    this.recordPopup({ openerId: guard.openerId, url, disposition: 'navigation', allowed: false, reason: 'shield', time: Date.now() });
    // Leave Chromium's navigation callback before closing.
    setImmediate(() => {
      if (tab.contents.isDestroyed()) return;
      if (this.activeId === tab.id && this.tabs.has(guard.openerId)) this.activate(guard.openerId, false);
      tab.contents.close();
    });
    return true;
  }

  private recordPopup(decision: PopupDecision): void {
    this.popupDecisions.push(decision);
    if (this.popupDecisions.length > POPUP_LOG_LIMIT) {
      this.popupDecisions.shift();
    }
  }

  private forget(id: number): void {
    this.tabs.delete(id);
    if (this.activeId === id) {
      const next = [...this.tabs.keys()].at(-1);
      this.activeId = next;
      if (!this.window.isDestroyed()) {
        if (!this.closingAll && next !== undefined) this.activate(next, false);
        else this.layout();
      }
    }
    this.options.onChange?.();
  }

  private layout(): void {
    if (this.window.isDestroyed()) return;
    const { width, height } = this.window.getContentBounds();
    // BUG-132: a minimized window reports 0x0 content bounds; views keep their size until restore.
    const minimized = this.window.isMinimized();
    for (const tab of this.tabs.values()) {
      const isActive = tab.id === this.activeId && !tab.restorePending && !isFreshTab(tab);
      if (isActive && !minimized) {
        const top = this.fullscreen.pageId === tab.id ? FULLSCREEN_STRIP_HEIGHT : this.options.topInset ?? 0;
        tab.view.setBounds({ x: 0, y: top, width, height: Math.max(0, height - top) });
      }
      tab.view.setVisible(isActive);
    }
  }
}
