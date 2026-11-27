import { parse } from 'tldts';
import type { InspectorEntry, InspectorState } from '../../shared/inspector';
import type { RequestDecisionEvent } from './pipeline';

export const INSPECTOR_CAPACITY = 200;
const WEB_PROTOCOLS = new Set(['http:', 'https:', 'ws:', 'wss:']);
const TYPES = new Set(['mainFrame', 'subFrame', 'stylesheet', 'script', 'image', 'font', 'object', 'xhr', 'ping', 'cspReport', 'media', 'webSocket', 'popup', 'other']);

/** Omit all userinfo, ports, subdomains, paths, queries and fragments, without guessing tokens. */
export function inspectorTarget(raw: string): string {
  if (raw.length > 8192) return '[URL omitted]';
  try {
    const url = new URL(raw);
    if (!WEB_PROTOCOLS.has(url.protocol)) return '[non-web URL]';
    const host = parse(url.hostname, { allowPrivateDomains: true });
    // IPs/local names may identify a device or contain arbitrary identifiers; omit them.
    const domain = host.domain;
    if (host.isIp || !domain || host.publicSuffix === 'localhost' || domain.length > 253) return `${url.protocol}//[local host]`;
    return `${url.protocol}//${domain}`;
  } catch { return '[invalid URL]'; }
}

/** Only short hostname-only engine representations are safe to display verbatim. */
export function inspectorRule(raw: string | undefined): Pick<InspectorEntry, 'rule' | 'ruleStatus'> {
  if (raw === undefined) return { rule: null, ruleStatus: 'unavailable' };
  if (raw.length <= 256 && /^\|\|[a-z0-9.-]+\^(?:\$[a-z,~_-]+)?$/i.test(raw)) {
    const hostname = raw.slice(2, raw.indexOf('^'));
    const parsed = parse(hostname, { allowPrivateDomains: true });
    if (parsed.domain === hostname && !parsed.isIp) return { rule: raw, ruleStatus: 'available' };
  }
  return { rule: null, ruleStatus: 'withheld' };
}

/** Window-owned, opt-in memory. Uses the shell's existing observer; no hooks, files or timers. */
export class RequestInspector {
  private opened = false;
  private paused = false;
  private disposed = false;
  private revision = 0;
  private sequence = 0;
  private dropped = 0;
  private entries: InspectorEntry[] = [];

  constructor(private readonly isPrivate: boolean) {}

  open(): void {
    if (this.disposed || this.opened) return;
    this.opened = true; this.paused = false; this.revision++;
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false; this.paused = false; this.clear();
  }

  clear(): void { this.entries = []; this.dropped = 0; this.revision++; }
  pause(paused: boolean): void { this.paused = paused; this.revision++; }
  dispose(): void { this.close(); this.clear(); this.disposed = true; }

  /** The caller must first verify that the webContents belongs to this window. */
  observe(event: RequestDecisionEvent, tabId: number): boolean {
    if (this.disposed || !this.opened || this.paused) return false;
    const rule = 'rule' in event.decision ? inspectorRule(event.decision.rule)
      : { rule: null, ruleStatus: 'not-applicable' as const };
    this.entries.push({ sequence: ++this.sequence, tabId, time: event.time,
      target: inspectorTarget(event.url), type: TYPES.has(event.resourceType) ? event.resourceType : 'other',
      action: event.decision.action, ...rule });
    if (this.entries.length > INSPECTOR_CAPACITY) { this.entries.shift(); this.dropped++; }
    this.revision++;
    return true;
  }

  retain(ids: ReadonlySet<number>): void {
    const kept = this.entries.filter((entry) => ids.has(entry.tabId));
    if (kept.length !== this.entries.length) { this.entries = kept; this.revision++; }
  }

  state(): InspectorState {
    return { open: this.opened, paused: this.paused, private: this.isPrivate, revision: this.revision,
      capacity: INSPECTOR_CAPACITY, dropped: this.dropped,
      entries: this.opened ? this.entries.slice().reverse().map((entry) => ({ ...entry })) : [] };
  }
}
