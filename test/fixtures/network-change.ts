/**
 * BUG-066: Chromium aborts in-flight requests, loopback fixtures included, with
 * ERR_NETWORK_CHANGED when Windows reports an IP address or connectivity change
 * (observed on Wi-Fi, 2026-10-21). A rolling Chromium network log lets a suite prove
 * such an event happened during a check before retrying it; without that proof a
 * failure stands. Logs are deleted when a run passes and kept when it fails.
 */
import fs from 'node:fs';
import { netLog } from 'electron';

const CHANGE_EVENTS = new Set(['NETWORK_IP_ADDRESSES_CHANGED', 'NETWORK_CONNECTIVITY_CHANGED', 'NETWORK_CHANGED']);
interface NetLogFile {
  constants: { logEventTypes: Record<string, number>; timeTickOffset: number | string };
  events: { time: string; type: number; params?: { new_connection_type?: string } }[];
}

function read(file: string): NetLogFile {
  const text = fs.readFileSync(file, 'utf8');
  // A log stopped while events were being written can lack its closing brackets.
  try { return JSON.parse(text) as NetLogFile; } catch { return JSON.parse(`${text.trimEnd().replace(/,$/, '')}]}`) as NetLogFile; }
}

/** Network-change events at or after `since` (epoch ms), e.g. "NETWORK_CHANGED CONNECTION_WIFI". */
export function networkChangesIn(file: string, since: number): string[] {
  const log = read(file);
  const names = new Map(Object.entries(log.constants.logEventTypes).map(([name, id]) => [id, name]));
  const offset = Number(log.constants.timeTickOffset);
  return log.events.filter((event) => CHANGE_EVENTS.has(names.get(event.type) ?? '') && Number(event.time) + offset >= since)
    .map((event) => `${names.get(event.type)!}${event.params?.new_connection_type ? ` ${event.params.new_connection_type}` : ''}`);
}

export class NetworkChangeLog {
  private part = 0;
  private current: string | undefined;
  private readonly parts: string[] = [];
  constructor(private readonly base: string) {}

  async start(): Promise<void> {
    this.current = `${this.base}-${++this.part}.json`; this.parts.push(this.current);
    await netLog.startLogging(this.current, { captureMode: 'default' });
  }

  /** Stops the current part, reports changes since `since`, then continues in a new part. */
  async changesSince(since: number): Promise<string[]> {
    if (!this.current) return [];
    await netLog.stopLogging();
    try { return networkChangesIn(this.current, since); } finally { await this.start(); }
  }

  /** A passing run: stop and delete every part. */
  async discard(): Promise<void> {
    if (netLog.currentlyLogging) await netLog.stopLogging();
    for (const file of this.parts) fs.rmSync(file, { force: true });
  }

  /** A failing run: stop and keep every part as evidence. */
  async keep(): Promise<string[]> {
    if (netLog.currentlyLogging) await netLog.stopLogging();
    return [...this.parts];
  }
}
