import type { Session } from 'electron';
import type { HorizonShield, ShieldDecision } from './shield';

/** One network decision, as seen by diagnostics observers. */
export interface RequestDecisionEvent {
  readonly requestId: number;
  readonly webContentsId: number | undefined;
  readonly url: string;
  readonly resourceType: string;
  readonly decision: ShieldDecision | { readonly action: 'error-blocked' | 'error-allowed' };
  readonly time: number;
}

export type RequestObserver = (event: RequestDecisionEvent) => void;

const installed = new WeakMap<Session, PolicyPipeline>();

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

  private constructor(
    private readonly session: Session,
    private readonly shield: HorizonShield,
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
    session.webRequest.onHeadersReceived({ urls: ['<all_urls>'] }, (details, callback) => {
      pipeline.shield.onHeadersReceived(details, callback);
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

  /** Register a diagnostics observer. Returns an unsubscribe function. */
  addObserver(observer: RequestObserver): () => void {
    this.observers.add(observer);
    return () => this.observers.delete(observer);
  }

  /** Remove this session's hooks. Only for disposing a session that will never load again. */
  uninstall(): void {
    this.session.webRequest.onBeforeRequest(null);
    this.session.webRequest.onHeadersReceived(null);
    this.observers.clear();
    installed.delete(this.session);
  }

  private onBeforeRequest(details: Electron.OnBeforeRequestListenerDetails): Electron.CallbackResponse {
    let decision: RequestDecisionEvent['decision'];
    let response: Electron.CallbackResponse;
    try {
      const shieldDecision = this.shield.decide(details);
      decision = shieldDecision;
      response =
        shieldDecision.action === 'block'
          ? { cancel: true }
          : shieldDecision.action === 'redirect'
            ? { redirectURL: shieldDecision.redirectURL }
            : {};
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
