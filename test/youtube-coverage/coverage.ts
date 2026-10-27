/**
 * Offline YouTube coverage check (test-only). Asks Horizon Shield's own engine API —
 * the same `decide`/`cosmeticsFor` calls the policy pipeline and cosmetic IPC make —
 * for each case, with the watch page as the requesting document. No network access.
 */
import os from 'node:os';
import path from 'node:path';
import { NetworkFilter } from '@ghostery/adblocker';
import type { ListRecord } from '../../src/main/shield/filter-cache';
import { enginesFromRecords } from '../../src/main/shield/filter-updates';
import type { HorizonShield } from '../../src/main/shield/shield';
import { COSMETIC_CASES, NETWORK_CASES, PRUNING_GATE_LIST, WATCH_URL, YOUTUBE_ORIGIN, type NetworkCase } from './cases';

export type Mode = 'balanced' | 'strict';

/**
 * The installed browser's downloaded-list cache, read only (`<userData>/filters`).
 * `VOID_HORIZON_FILTER_CACHE` points elsewhere. Only the manifest and hash-named list
 * files are read; no other profile data.
 */
export function ownerFilterCacheDir(): string {
  return process.env['VOID_HORIZON_FILTER_CACHE'] ?? path.join(process.env['APPDATA'] ?? os.homedir(), 'VOID HORIZON', 'filters');
}

export interface CaseOutcome {
  readonly id: string;
  readonly kind: 'network' | 'cosmetic';
  readonly expected: string;
  readonly actual: string;
  readonly ok: boolean;
  /** Matching rule as the engine prints it, and the list that contains it (or 'unattributed'). */
  readonly rule?: string;
  readonly list?: string;
  /** True when a different rule than the cited bundled one now provides the coverage. */
  readonly ruleChanged?: boolean;
}

export interface ModeCoverage {
  readonly mode: Mode;
  readonly lists: readonly string[];
  readonly outcomes: readonly CaseOutcome[];
  readonly failures: readonly CaseOutcome[];
  /** Scriptlets the engine produced for a watch page; Horizon Shield never runs them. */
  readonly droppedScripts: number;
  /** The authored player-response pruning is enabled for this engine (EasyList active). */
  readonly pruningEnabled: boolean;
}

export interface SetCoverage {
  readonly label: string;
  readonly lists: readonly { readonly name: string; readonly title: string; readonly version: string; readonly origin: string; readonly sha256: string }[];
  readonly youtubeScriptletRules: number;
  readonly modes: readonly ModeCoverage[];
}

function details(item: NetworkCase): Electron.OnBeforeRequestListenerDetails {
  const frame = { origin: YOUTUBE_ORIGIN, parent: null, top: { url: WATCH_URL } };
  return { id: 1, url: item.url, method: 'GET', resourceType: item.type, referrer: WATCH_URL, timestamp: 0,
    uploadData: [], webContentsId: 1, frame } as unknown as Electron.OnBeforeRequestListenerDetails;
}

function printed(raw: string): string | undefined {
  return NetworkFilter.parse(raw)?.toString();
}

/** Which list holds the rule the engine printed; scans only lines sharing its hostname anchor. */
function attribute(records: readonly ListRecord[], rule: string, cited: NetworkCase): string {
  if (cited.rule !== undefined && printed(cited.rule) === rule) {
    const record = records.find((item) => item.title === cited.list);
    if (record?.text.split(/\r?\n/).includes(cited.rule)) return record.title;
  }
  const anchor = /^@?@?\|\|([a-z0-9.-]+)/i.exec(rule)?.[1];
  for (const record of records) {
    for (const line of record.text.split(/\r?\n/)) {
      if (anchor !== undefined && !line.includes(anchor)) continue;
      if (line.startsWith('!') || line.includes('#')) continue;
      if (printed(line) === rule) return record.title;
    }
  }
  return 'unattributed';
}

function checkMode(mode: Mode, shield: HorizonShield, records: readonly ListRecord[]): ModeCoverage {
  const outcomes: CaseOutcome[] = [];
  for (const item of NETWORK_CASES) {
    const decision = shield.decide(details(item));
    const rule = 'rule' in decision ? decision.rule : undefined;
    const ok = decision.action === item.expect;
    const cited = item.rule === undefined ? undefined : printed(item.rule);
    outcomes.push({ id: item.id, kind: 'network', expected: item.expect, actual: decision.action, ok,
      ...(rule === undefined ? {} : { rule, list: attribute(records, rule, item), ruleChanged: cited !== rule }) });
  }
  const { styles, droppedScripts } = shield.cosmeticsFor(WATCH_URL, undefined);
  for (const item of COSMETIC_CASES) {
    const present = styles.includes(item.selector);
    outcomes.push({ id: item.id, kind: 'cosmetic', expected: 'hidden', actual: present ? 'hidden' : 'missing', ok: present,
      ...(present ? { rule: item.rule, list: item.list } : {}) });
  }
  return { mode, lists: shield.lists, outcomes, failures: outcomes.filter((outcome) => !outcome.ok), droppedScripts,
    // Mirrors the gate in shield/cosmetics.ts (`lists.includes('EasyList')`).
    pruningEnabled: shield.lists.includes(PRUNING_GATE_LIST) };
}

/** Evaluate every case in Balanced and (when available) Strict for one list set. */
export function evaluateCoverage(label: string, records: readonly ListRecord[]): SetCoverage {
  const set = enginesFromRecords(records);
  const modes: ModeCoverage[] = [checkMode('balanced', set.balanced.shield, records.filter((record) => !record.strictOnly))];
  if (set.strict) modes.push(checkMode('strict', set.strict.shield, records));
  const youtubeScriptletRules = records.reduce((count, record) => count + record.text.split(/\r?\n/)
    .filter((line) => /(?:^|,)(?:[a-z]+\.)?youtube\.com[^#]*#[@%]?#\+js\(/.test(line)).length, 0);
  return { label, youtubeScriptletRules, modes,
    lists: records.map((record) => ({ name: record.name, title: record.title, version: record.version, origin: record.origin, sha256: record.sha256 })) };
}

/** One line per lost case, naming the list set, mode, case and the bundled rule it relied on. */
export function describeFailures(coverage: SetCoverage): string[] {
  return coverage.modes.flatMap((mode) => mode.failures.map((failure) => {
    const network = NETWORK_CASES.find((item) => item.id === failure.id);
    const cosmetic = COSMETIC_CASES.find((item) => item.id === failure.id);
    const cited = network?.rule === undefined ? cosmetic === undefined ? '' : ` (bundled: ${cosmetic.list} ${cosmetic.rule})` : ` (bundled: ${network.list} ${network.rule})`;
    const reason = failure.expected === 'allow' ? `now ${failure.actual} by ${failure.rule ?? 'an engine error'} [${failure.list ?? '?'}]` : 'lost its rule';
    return `[${coverage.label} ${mode.mode}] ${failure.id} ${reason}${cited}`;
  }));
}
