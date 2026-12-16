import type { Session } from 'electron';
import type { ShieldMode, ShieldStatus } from '../../shared/browser';
import { SiteExceptions } from './exceptions';
import type { HorizonShield, ShieldDecision } from './shield';
import { siteOf } from './site';
import { requestTopUrl, type TopDetails } from './source-context';
import { pdfAsDownload } from '../viewer-format';
import { identityFor, runtimeUserAgent } from '../user-agent';

/** One network decision, as seen by diagnostics observers. */
export interface RequestDecisionEvent {
  readonly requestId: number;
  readonly webContentsId: number | undefined;
  readonly url: string;
  readonly resourceType: string;
  readonly decision:
    | ShieldDecision
    | { readonly action: 'error-blocked' | 'error-allowed' }
    | { readonly action: 'exception'; readonly site: string };
  readonly time: number;
}

export type RequestObserver = (event: RequestDecisionEvent) => void;

const installed = new WeakMap<Session, PolicyPipeline>();
/** BUG-141: pop-up decisions have no Chromium request id; negative ids never collide with real ones. */
let popupSequence = 0;

/**
 * The only owner of `session.webRequest` listeners.
 *
 * Electron keeps a single listener per webRequest event ("only the last
 * attached listener will be used"), so every hook is registered here, once
 * per session. Diagnostics plug in as observers; they cannot replace the
 * Shield decision.
 */
export class PolicyPipeline {
  private readonly observers = new Set<RequestObserver>();
  private readonly modeObservers = new Set<() => void>();
  private catalog: { balanced: { shield: HorizonShield; status: ShieldStatus };
    strict?: { shield: HorizonShield; status: ShieldStatus } } | undefined;
  private currentStatus: ShieldStatus | undefined;
  private youtubeVideoAds = false;
  /** User-approved "Off for this site" exceptions for this session's profile. */
  readonly exceptions = new SiteExceptions();

  private constructor(
    private readonly session: Session,
    private shield: HorizonShield,
  ) {}

  /** Attach Shield to `session`. Must run before the session loads anything. */
  static install(session: Session, shield: HorizonShield): PolicyPipeline {
    if (installed.has(session)) {
      throw new Error('PolicyPipeline is already installed on this session');
    }
    const pipeline = new PolicyPipeline(session, shield);
    session.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => {
      callback(pipeline.onBeforeRequest(details));
    });
    // BUG-129: a main-frame request carries the identity its document will have (user-agent.ts).
    session.webRequest.onBeforeSendHeaders({ urls: ['<all_urls>'], types: ['mainFrame'] }, (details, callback) => {
      callback(pipeline.mainFrameHeaders(details));
    });
    session.webRequest.onHeadersReceived({ urls: ['<all_urls>'] }, (details, callback) => {
      // Top-level PDFs take the download path into the fetch-once viewer (same single listener).
      const respond = (response: Electron.HeadersReceivedResponse): void => callback(pdfAsDownload(details, response));
      // A site exception also skips `$csp` injection for that site's documents.
      if (pipeline.exceptedSite(details) !== undefined) respond({});
      else pipeline.shield.onHeadersReceived(details, respond);
    });
    installed.set(session, pipeline);
    return pipeline;
  }

  static forSession(session: Session): PolicyPipeline | undefined {
    return installed.get(session);
  }

  get shieldEngine(): HorizonShield {
    return this.shield;
  }

  /** Attach startup-validated mode choices once; never installs/replaces request hooks. */
  configureModes(status: ShieldStatus, strict?: { shield: HorizonShield; status: ShieldStatus }): void {
    if (this.catalog !== undefined) throw new Error('Shield modes are already configured');
    this.currentStatus = { ...status, mode: 'balanced', strictAvailable: strict !== undefined };
    this.catalog = { balanced: { shield: this.shield, status: this.currentStatus }, strict };
  }

  /** Seed independent Balanced/Strict choices from the current validated list set.
   * Never copy mode, exceptions, counters, observers or personal preferences. The
   * "Remove YouTube video ads" choice is copied at open, like the list set (BUG-128).
   */
  copyProtectionTo(target: PolicyPipeline): void {
    target.youtubeVideoAds = this.youtubeVideoAds;
    if (this.catalog === undefined) return; // Fixture-only profiles have no catalog.
    target.shield = this.catalog.balanced.shield;
    target.configureModes(this.catalog.balanced.status, this.catalog.strict);
  }

  get protectionStatus(): ShieldStatus | undefined { return this.currentStatus; }

  /** "Remove YouTube video ads" (BUG-128): separate from EasyList. The normal profile applies the saved choice
   * (on by default since 2026-12-16) before its first navigation; a profile without preferences starts off. */
  get removeYouTubeVideoAds(): boolean { return this.youtubeVideoAds; }

  /** Open YouTube pages switch future player data through the mode observers; nothing reloads. */
  setRemoveYouTubeVideoAds(enabled: boolean): void {
    if (this.youtubeVideoAds === enabled) return;
    this.youtubeVideoAds = enabled;
    for (const observer of this.modeObservers) { try { observer(); } catch { /* UI cannot affect protection. */ } }
  }

  setMode(mode: ShieldMode): void {
    if (this.currentStatus?.state !== 'active' || this.catalog === undefined) throw new Error('Horizon Shield is not active');
    const selected = this.catalog[mode];
    if (selected === undefined) throw new Error(this.currentStatus.strictError || 'Strict filters are unavailable');
    if (this.currentStatus.mode === mode) return;
    this.shield = selected.shield;
    this.currentStatus = { ...selected.status, mode, strictAvailable: this.catalog.strict !== undefined };
    for (const observer of this.modeObservers) { try { observer(); } catch { /* UI cannot affect protection. */ } }
  }

  /**
   * Replace the engines after a list update or rollback. Only references change: the
   * registered webRequest listeners, sessions, exceptions and pages are untouched, and
   * nothing reloads. The selected mode is kept when the new set still offers it.
   */
  replaceEngines(balanced: { shield: HorizonShield; status: ShieldStatus }, strict?: { shield: HorizonShield; status: ShieldStatus }): void {
    if (this.currentStatus?.state !== 'active' || this.catalog === undefined) throw new Error('Horizon Shield is not active');
    const mode: ShieldMode = this.currentStatus.mode === 'strict' && strict !== undefined ? 'strict' : 'balanced';
    const strictAvailable = strict !== undefined;
    this.catalog = { balanced: { shield: balanced.shield, status: { ...balanced.status, mode: 'balanced', strictAvailable } }, strict };
    const selected = mode === 'strict' && strict !== undefined ? strict : this.catalog.balanced;
    this.shield = selected.shield;
    this.currentStatus = { ...selected.status, mode, strictAvailable };
    for (const observer of this.modeObservers) { try { observer(); } catch { /* UI cannot affect protection. */ } }
  }

  /** Mode state is shared by windows of this profile, separate from private profiles. */
  addModeObserver(observer: () => void): () => void {
    this.modeObservers.add(observer);
    return () => this.modeObservers.delete(observer);
  }

  /** Register a diagnostics observer. Returns an unsubscribe function. */
  addObserver(observer: RequestObserver): () => void {
    this.observers.add(observer);
    return () => this.observers.delete(observer);
  }

  /** Remove this session's hooks. Only for disposing a session that will never load again. */
  uninstall(): void {
    this.session.webRequest.onBeforeRequest(null);
    this.session.webRequest.onBeforeSendHeaders(null);
    this.session.webRequest.onHeadersReceived(null);
    this.observers.clear();
    this.modeObservers.clear();
    this.exceptions.clear();
    installed.delete(this.session);
  }

  /** The excepted site a request belongs to (its top-level document; documents use their own URL). */
  exceptedSite(details: { readonly url: string; readonly resourceType: string } & TopDetails): string | undefined {
    if (this.exceptions.size === 0) return undefined;
    const site = siteOf(details.resourceType === 'mainFrame' ? details.url : requestTopUrl(details));
    return this.exceptions.has(site) ? site : undefined;
  }

  /**
   * BUG-129: Google's sign-in hosts get Electron's own user agent, every other document the session's plain
   * one. Main frames only (the listener filter); the tab's page identity follows in user-agent.ts. A failure
   * leaves the request unchanged rather than holding it.
   */
  mainFrameHeaders(details: Electron.OnBeforeSendHeadersListenerDetails): Electron.BeforeSendResponse {
    try {
      const runtime = runtimeUserAgent();
      if (runtime === undefined) return {};
      const requestHeaders: Record<string, string> = {};
      for (const [name, value] of Object.entries(details.requestHeaders)) if (name.toLowerCase() !== 'user-agent') requestHeaders[name] = value;
      requestHeaders['User-Agent'] = identityFor(details.url, this.session.getUserAgent(), runtime);
      return { requestHeaders };
    } catch {
      return {};
    }
  }

  /**
   * BUG-141: must a pop-up or new tab to `url` be refused? The lists' `$popup` rules, judged against
   * the opener's top-level page; "Off for this site" on the opener's site allows it. Observers see a
   * 'popup' decision on the opener tab. An engine error refuses the pop-up (fail closed).
   */
  decidePopup(openerId: number, openerUrl: string, url: string): boolean {
    let decision: RequestDecisionEvent['decision'];
    try {
      const site = this.exceptions.size === 0 ? undefined : siteOf(openerUrl);
      decision = site !== undefined && this.exceptions.has(site) ? { action: 'exception', site } : this.shield.decidePopup(url, openerUrl);
    } catch {
      decision = { action: 'error-blocked' };
    }
    this.notify({ requestId: -(++popupSequence), webContentsId: openerId, url, resourceType: 'popup', decision, time: Date.now() });
    return decision.action === 'block' || decision.action === 'error-blocked';
  }

  private onBeforeRequest(details: Electron.OnBeforeRequestListenerDetails): Electron.CallbackResponse {
    let decision: RequestDecisionEvent['decision'];
    let response: Electron.CallbackResponse;
    try {
      const site = this.exceptedSite(details);
      if (site !== undefined) {
        decision = { action: 'exception', site };
        response = {};
      } else {
        const shieldDecision = this.shield.decide(details);
        decision = shieldDecision;
        response =
          shieldDecision.action === 'block'
            ? { cancel: true }
            : shieldDecision.action === 'redirect'
              ? { redirectURL: shieldDecision.redirectURL }
              : {};
      }
    } catch {
      // Fail closed for subresources: an engine error must not turn protection off.
      const isDocument = details.resourceType === 'mainFrame';
      decision = { action: isDocument ? 'error-allowed' : 'error-blocked' };
      response = isDocument ? {} : { cancel: true };
    }
    this.notify({
      requestId: details.id,
      webContentsId: details.webContentsId,
      url: details.url,
      resourceType: details.resourceType,
      decision,
      time: Date.now(),
    });
    return response;
  }

  private notify(event: RequestDecisionEvent): void {
    for (const observer of this.observers) {
      try {
        observer(event);
      } catch {
        // Diagnostics must never affect blocking.
      }
    }
  }
}
