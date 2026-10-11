"""Phase 3l: per-list Horizon Shield choices with visible provenance.

Each approved list can be turned on or off in the Shield panel (normal profile).
Turned-off lists are neither parsed nor downloaded; at least one ads/tracker list
always stays on. Choices are saved as preferences schema 4 and applied before the
first navigation. Engines are rebuilt off-thread and checked like an update.
"""
import os
import sys
from pathlib import Path

from patchlib import ROOT, apply

HUNKS = [
# --- shared state and IPC ---------------------------------------------------
('src/shared/browser.ts', "  | { action: 'permissions-clear' }\n",
 "  | { action: 'permissions-clear' }\n  | { action: 'shield-list-enabled'; name: string; enabled: boolean }\n"),
('src/shared/browser.ts', "export interface ShieldListInfo { title: string; version: string; origin?: 'bundled' | 'downloaded' }\n",
 """export interface ShieldListInfo { title: string; version: string; origin?: 'bundled' | 'downloaded' }
/** List names as written in PROVENANCE.json; the only names IPC and preferences accept. */
export const isListName = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
/** One approved filter list: provenance plus the owner's on/off choice (Shield panel). */
export interface ListCatalogEntry {
  name: string; title: string; purpose: string; strictOnly: boolean; enabled: boolean;
  version: string; origin: 'bundled' | 'downloaded'; source: string; license: string; attribution: string;
}
"""),
('src/shared/browser.ts', "  status: 'idle' | 'checking' | 'updated' | 'current' | 'failed' | 'reverted';\n  operation?: 'check' | 'rollback';",
 "  status: 'idle' | 'checking' | 'updated' | 'current' | 'failed' | 'reverted' | 'applied';\n  /** 'select' turns one list on or off; it is not a network check. */\n  operation?: 'check' | 'rollback' | 'select';"),
('src/shared/browser.ts', "  listSchedule: ListScheduleState | null;\n}",
 "  listSchedule: ListScheduleState | null;\n  /** Approved lists with provenance and choices; null without a list updater (private windows). */\n  listCatalog: ListCatalogEntry[] | null;\n}"),
('src/shared/browser.ts', "    case 'permissions-clear':\n      if (keys === 'action') return { action: 'permissions-clear' };\n      break;\n",
 """    case 'permissions-clear':
      if (keys === 'action') return { action: 'permissions-clear' };
      break;
    case 'shield-list-enabled':
      if (keys === 'action,enabled,name' && isListName(record['name']) && typeof record['enabled'] === 'boolean')
        return { action: 'shield-list-enabled', name: record['name'], enabled: record['enabled'] };
      break;
"""),
# --- list records carry provenance --------------------------------------------
('src/main/shield/filter-cache.ts', "  readonly origin: 'bundled' | 'downloaded';\n  readonly text: string;\n}",
 "  readonly origin: 'bundled' | 'downloaded';\n  /** Provenance from the bundled PROVENANCE.json, shown in the Shield panel. */\n  readonly license: string;\n  readonly attribution: string;\n  readonly text: string;\n}"),
('src/main/shield/baseline.ts', "const MAX_LISTS = 8;\n",
 "const MAX_LISTS = 8;\n/** The list-name format IPC and preferences accept (shared `isListName`). */\nconst LIST_NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;\n"),
('src/main/shield/baseline.ts', "        name: text(record, 'name'), title, sha256, strictOnly,",
 "        name: text(record, 'name', LIST_NAME), title, sha256, strictOnly,"),
# --- startup parses only the lists the owner keeps on --------------------------
('src/main/shield/startup.ts', "import { enginesFromRecords } from './filter-updates';\n",
 "import { enginesFromRecords } from './filter-updates';\nimport { selectLists } from './list-selection';\n"),
('src/main/shield/startup.ts', "  readonly cacheNotice: string;\n}",
 "  readonly cacheNotice: string;\n  /** Known lists the saved choice keeps off (catalog order). */\n  readonly disabled: readonly string[];\n  /** Why a saved list choice could not be applied as written, or ''. */\n  readonly selectionNotice: string;\n}"),
('src/main/shield/startup.ts', "    sha256: list.sha256, origin: 'bundled', text: result.sources[index]!.text,",
 "    sha256: list.sha256, origin: 'bundled', license: list.license, attribution: list.attribution, text: result.sources[index]!.text,"),
('src/main/shield/startup.ts', "  { cacheDir }: { cacheDir?: string } = {},",
 "  { cacheDir, disabled = [] }: { cacheDir?: string; disabled?: readonly string[] } = {},"),
('src/main/shield/startup.ts', """      let selected = cached;
      let set;
      try {
        set = enginesFromRecords(selected.records, strictError);
      } catch (cacheError: unknown) {
        if (selected.records.every((record) => record.origin === 'bundled')) throw cacheError;
        selected = { records: bundled, updatedAt: '',
          notice: `Downloaded lists could not be parsed (${cacheError instanceof Error ? cacheError.message : String(cacheError)}). The bundled lists are in use.` };
        set = enginesFromRecords(bundled, strictError);
      }
      return { shield: set.balanced.shield, status: set.balanced.status, strict: set.strict, strictError: set.balanced.status.strictError ?? '',
        records: selected.records, bundled, updatedAt: selected.updatedAt, cacheNotice: selected.notice };""",
 """      let selected = cached;
      // Only lists the owner keeps on are parsed; every approved list stays in `records`.
      let chosen = selectLists(selected.records, disabled);
      let set;
      try {
        set = enginesFromRecords(chosen.enabled, strictError || chosen.strictError);
      } catch (cacheError: unknown) {
        if (selected.records.every((record) => record.origin === 'bundled')) throw cacheError;
        selected = { records: bundled, updatedAt: '',
          notice: `Downloaded lists could not be parsed (${cacheError instanceof Error ? cacheError.message : String(cacheError)}). The bundled lists are in use.` };
        chosen = selectLists(bundled, disabled);
        set = enginesFromRecords(chosen.enabled, strictError || chosen.strictError);
      }
      // A Strict list the owner turned off is a choice, not a startup failure to carry forward.
      return { shield: set.balanced.shield, status: set.balanced.status, strict: set.strict,
        strictError: chosen.strictError && !strictError ? '' : set.balanced.status.strictError ?? '',
        records: selected.records, bundled, updatedAt: selected.updatedAt, cacheNotice: selected.notice,
        disabled: chosen.disabled, selectionNotice: chosen.notice };"""),
('src/main/shield/startup.ts', "    records: [], bundled: [], updatedAt: '', cacheNotice: '' };",
 "    records: [], bundled: [], updatedAt: '', cacheNotice: '', disabled: [], selectionNotice: '' };"),
# --- updater: choices, catalog, per-list probes ----------------------------------
('src/main/shield/filter-updates.ts', "import type { ListUpdateState, ShieldListInfo, ShieldStatus } from '../../shared/browser';",
 "import type { ListCatalogEntry, ListUpdateState, ShieldListInfo, ShieldStatus } from '../../shared/browser';"),
('src/main/shield/filter-updates.ts', "import { parseOffThread } from './parse-off-thread';\n",
 "import { LIST_PURPOSE, selectLists } from './list-selection';\nimport { parseOffThread } from './parse-off-thread';\n"),
('src/main/shield/filter-updates.ts', """/** Parser compatibility check: a new engine must still make well-known decisions. */
export function compatibilityProblem(set: EngineSet): string | undefined {
  for (const [label, engine] of [['Balanced', set.balanced.shield], ['Strict', set.strict?.shield]] as const) {
    if (engine === undefined) continue;
    if (engine.decide(probe('https://securepubads.g.doubleclick.net/tag/js/gpt.js')).action !== 'block') return `${label} engine no longer blocks a known ad script`;
""", """/** A well-known request each approved network list blocks on its own (checked against the bundled lists). */
const LIST_PROBES: Readonly<Record<string, readonly [string, string]>> = {
  easylist: ['https://securepubads.g.doubleclick.net/tag/js/gpt.js', 'a known ad script'],
  easyprivacy: ['https://www.google-analytics.com/analytics.js', 'a known tracking script'],
};

/** Parser compatibility check: a new engine must still make well-known decisions for the lists it contains. */
export function compatibilityProblem(set: EngineSet, names: readonly string[] = ['easylist']): string | undefined {
  for (const [label, engine] of [['Balanced', set.balanced.shield], ['Strict', set.strict?.shield]] as const) {
    if (engine === undefined) continue;
    for (const name of names) {
      const known = LIST_PROBES[name];
      if (known !== undefined && engine.decide(probe(known[0])).action !== 'block') return `${label} engine no longer blocks ${known[1]}`;
    }
"""),
('src/main/shield/filter-updates.ts', "  readonly now?: () => Date;\n}",
 "  readonly now?: () => Date;\n  /** Approved lists the owner turned off; they are neither parsed nor downloaded. */\n  readonly disabled?: readonly string[];\n  /** Save a changed list choice (normal-profile preferences), after it is applied. */\n  readonly saveSelection?: (disabled: readonly string[]) => void;\n}"),
('src/main/shield/filter-updates.ts', "  private records: ListRecord[];\n  private readonly limits: UpdateLimits;",
 "  private records: ListRecord[];\n  private disabled: readonly string[];\n  private readonly limits: UpdateLimits;"),
('src/main/shield/filter-updates.ts', "    this.records = [...options.records];\n",
 "    this.records = [...options.records];\n    this.disabled = selectLists(options.records, options.disabled).disabled;\n"),
('src/main/shield/filter-updates.ts', "  get active(): readonly ListRecord[] { return this.records; }\n",
 """  get active(): readonly ListRecord[] { return this.records; }
  /** Every approved list with provenance and the owner's choice, in catalog order. */
  get catalog(): ListCatalogEntry[] {
    return this.records.map((record) => ({ name: record.name, title: record.title,
      purpose: LIST_PURPOSE[record.name] ?? (record.strictOnly ? 'Annoyances' : 'Ads and trackers'), strictOnly: record.strictOnly,
      enabled: !this.disabled.includes(record.name), version: record.version, origin: record.origin,
      source: record.url, license: record.license, attribution: record.attribution }));
  }
"""),
('src/main/shield/filter-updates.ts', "      for (const record of this.records) {\n        const data = await this.download(record);",
 "      for (const record of this.records) {\n        // A list the owner turned off is not downloaded; its stored version is kept for later.\n        if (this.disabled.includes(record.name)) { next.push(record); continue; }\n        const data = await this.download(record);"),
('src/main/shield/filter-updates.ts', "detail: `Lists are up to date (${this.describe(this.records)}).`",
 "detail: `Lists are up to date (${this.describe(this.records.filter((record) => !this.disabled.includes(record.name)))}).`"),
('src/main/shield/filter-updates.ts', "  /** Return to the previous set (the last known-good lists before the latest change). */\n",
 """  /**
   * Turn one approved list on or off. Refusals throw before anything changes. New engines
   * are parsed off the main thread and checked like an update, then swapped in by
   * reference: no hook, tab or page is touched and nothing reloads.
   */
  setListEnabled(name: string, enabled: boolean): Promise<ListUpdateState> {
    const record = this.records.find((item) => item.name === name);
    if (!this.current.available || record === undefined) throw new Error('Unknown filter list');
    if (this.current.status === 'checking') throw new Error('A list operation is in progress');
    const disabled = this.records.filter((item) => item.name === name ? !enabled : this.disabled.includes(item.name)).map((item) => item.name);
    if (!this.records.some((item) => !item.strictOnly && !disabled.includes(item.name))) throw new Error('At least one ads or tracker list must stay on');
    if (disabled.join(',') === this.disabled.join(',')) return Promise.resolve(this.state);
    return this.select(record, disabled, enabled);
  }

  private async select(record: ListRecord, disabled: readonly string[], enabled: boolean): Promise<ListUpdateState> {
    const verb = enabled ? 'on' : 'off';
    this.set({ status: 'checking', operation: 'select', detail: `Turning ${verb} ${record.title}…` });
    try {
      const set = await this.build(this.records, disabled);
      this.options.apply(set);
      this.disabled = disabled;
      try { this.options.saveSelection?.(disabled); } catch { /* The preferences store reports its own save problems. */ }
      this.set({ status: 'applied', detail: `${record.title} is ${verb}. New requests use the change now; pages already open are not reloaded.` });
    } catch (error: unknown) {
      this.set({ status: 'failed', detail: `Could not turn ${verb} ${record.title}: ${error instanceof Error ? error.message : String(error)}. The previous list choice stays active.` });
    }
    return this.state;
  }

  /** Return to the previous set (the last known-good lists before the latest change). */
"""),
('src/main/shield/filter-updates.ts', """  private async build(records: readonly ListRecord[]): Promise<EngineSet> {
    const strict = records.some((record) => record.strictOnly);""",
 """  /** Engines for the lists the owner keeps on; every approved record stays stored and listed. */
  private async build(all: readonly ListRecord[], disabled: readonly string[] = this.disabled): Promise<EngineSet> {
    const chosen = selectLists(all, disabled);
    const records = chosen.enabled;
    const strict = records.some((record) => record.strictOnly);"""),
('src/main/shield/filter-updates.ts', """    const set = enginesFromParsed(records, shields, this.options.strictError);
    const problem = compatibilityProblem(set);""",
 """    const set = enginesFromParsed(records, shields, this.options.strictError || chosen.strictError);
    const problem = compatibilityProblem(set, records.map((record) => record.name));"""),
# --- schedule: a list choice is not a network check -----------------------------
('src/main/shield/filter-schedule.ts', """    this.cancel(); const now = this.clock.now(); const r = this.store.record;
    if (state.status === 'updated' || state.status === 'current') {""",
 """    this.cancel(); const now = this.clock.now(); const r = this.store.record;
    // Turning a list on or off is not a network check: no history, success or backoff.
    if (state.operation === 'select') { this.arm(); this.changed(); return; }
    if (state.status === 'updated' || state.status === 'current') {"""),
# --- preferences schema 4 -----------------------------------------------------------
('src/main/preferences.ts', " * - Schema 3 adds opt-in automatic list checks, off for older files.",
 " * - Schema 4 adds the owner's filter list choices (`disabledLists`); older files keep\n *   every list on and are not rewritten on load.\n * - Schema 3 adds opt-in automatic list checks, off for older files."),
('src/main/preferences.ts', "import type { SearchProvider, ShieldMode, ShieldStatus } from '../shared/browser';",
 "import { isListName, type SearchProvider, type ShieldMode, type ShieldStatus } from '../shared/browser';"),
('src/main/preferences.ts', "export const PREFERENCES_SCHEMA = 3;", "export const PREFERENCES_SCHEMA = 4;"),
('src/main/preferences.ts', "const KEYS = [...KEYS_V2, 'autoUpdateLists'];",
 "const KEYS_V3 = [...KEYS_V2, 'autoUpdateLists'];\nconst KEYS = [...KEYS_V3, 'disabledLists'];\n/** Matches the bundled catalog bound (baseline MAX_LISTS). */\nexport const MAX_DISABLED_LISTS = 8;"),
('src/main/preferences.ts', "  readonly autoUpdateLists: boolean;\n}",
 "  readonly autoUpdateLists: boolean;\n  /** Approved filter lists the owner turned off (schema 4). Never every ads/tracker list. */\n  readonly disabledLists: readonly string[];\n}"),
('src/main/preferences.ts', "freeze('duckduckgo', 'balanced', [], false, false);", "freeze('duckduckgo', 'balanced', [], false, false, []);"),
('src/main/preferences.ts', """function freeze(searchProvider: SearchProvider, shieldMode: ShieldMode, siteExceptions: readonly string[], askDownloadDestination: boolean, autoUpdateLists: boolean): Preferences {
  return Object.freeze({ searchProvider, shieldMode, siteExceptions: Object.freeze([...siteExceptions]), askDownloadDestination, autoUpdateLists });""",
 """function freeze(searchProvider: SearchProvider, shieldMode: ShieldMode, siteExceptions: readonly string[], askDownloadDestination: boolean, autoUpdateLists: boolean, disabledLists: readonly string[]): Preferences {
  return Object.freeze({ searchProvider, shieldMode, siteExceptions: Object.freeze([...siteExceptions]), askDownloadDestination, autoUpdateLists, disabledLists: Object.freeze([...disabledLists]) });"""),
('src/main/preferences.ts', "!(legacy ? KEYS_V1 : record['schema'] === 2 ? KEYS_V2 : KEYS).includes(key)",
 "!(legacy ? KEYS_V1 : record['schema'] === 2 ? KEYS_V2 : record['schema'] === 3 ? KEYS_V3 : KEYS).includes(key)"),
('src/main/preferences.ts', """  if (typeof auto !== 'boolean') problems.push('automatic list checks reset to off');
  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true, auto === true), problems };""",
 """  if (typeof auto !== 'boolean') problems.push('automatic list checks reset to off');
  const chosen = (record['schema'] as number) < 4 ? [] : record['disabledLists'];
  const lists = new Set<string>();
  if (!Array.isArray(chosen)) problems.push('filter list choices reset to all on');
  else {
    let dropped = 0;
    for (const entry of chosen as unknown[]) {
      if (!isListName(entry) || lists.has(entry) || lists.size >= MAX_DISABLED_LISTS) dropped += 1;
      else lists.add(entry);
    }
    if (dropped > 0) problems.push(`${dropped} invalid or duplicate filter list choice(s) dropped`);
  }
  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true, auto === true, [...lists].sort()), problems };"""),
('src/main/preferences.ts', "    if (typeof next.autoUpdateLists !== 'boolean') throw new Error('Invalid automatic update choice');\n",
 "    if (typeof next.autoUpdateLists !== 'boolean') throw new Error('Invalid automatic update choice');\n    if (!Array.isArray(next.disabledLists) || next.disabledLists.length > MAX_DISABLED_LISTS || !next.disabledLists.every(isListName)) throw new Error('Invalid filter list choice');\n"),
('src/main/preferences.ts', "    this.current = freeze(next.searchProvider, next.shieldMode, sites, next.askDownloadDestination, next.autoUpdateLists);",
 "    this.current = freeze(next.searchProvider, next.shieldMode, sites, next.askDownloadDestination, next.autoUpdateLists, [...new Set(next.disabledLists)].sort());"),
('src/main/preferences.ts', "askDownloadDestination: this.current.askDownloadDestination, autoUpdateLists: this.current.autoUpdateLists },",
 "askDownloadDestination: this.current.askDownloadDestination, autoUpdateLists: this.current.autoUpdateLists, disabledLists: this.current.disabledLists },"),
# --- main wiring ------------------------------------------------------------------------
('src/main/main.ts', "  const cacheDir = path.join(app.getPath('userData'), 'filters');\n  const startup = await initializeShield(",
 "  const cacheDir = path.join(app.getPath('userData'), 'filters');\n  // Normal-profile preferences load before Shield, so turned-off lists are never parsed,\n  // and apply before any window or navigation.\n  const preferences = PreferenceStore.open(app.getPath('userData'));\n  const startup = await initializeShield("),
('src/main/main.ts', "  }) === 1, { cacheDir });", "  }) === 1, { cacheDir, disabled: preferences.values.disabledLists });"),
('src/main/main.ts', "  // Normal-profile preferences load and apply before any window or navigation.\n  const preferences = PreferenceStore.open(app.getPath('userData'));\n",
 "  if (startup.selectionNotice) preferences.addNote(startup.selectionNotice);\n"),
('src/main/main.ts', "    apply: (set) => profile.pipeline.replaceEngines(set.balanced, set.strict), onChange: () => windows?.refreshNormal(),\n  });",
 """    disabled: startup.disabled, saveSelection: (disabled) => { preferences.update({ disabledLists: disabled }); },
    apply: (set) => applyEngineSet(profile.pipeline, preferences, set), onChange: () => windows?.refreshNormal(),
  });"""),
# --- shell -------------------------------------------------------------------------------
('src/main/browser-shell.ts', "      lists: this.updater?.state ?? null, listSchedule: this.windows.schedule?.state ?? null,",
 "      lists: this.updater?.state ?? null, listSchedule: this.windows.schedule?.state ?? null, listCatalog: this.updater?.catalog ?? null,"),
('src/main/browser-shell.ts', "      case 'shield-lists-revert': if (!this.updater) throw new Error('List updates are not available'); void this.updater.revert(); break;\n",
 """      case 'shield-lists-revert': if (!this.updater) throw new Error('List updates are not available'); void this.updater.revert(); break;
      case 'shield-list-enabled':
        if (!this.updater || this.profile.kind !== 'normal' || this.openPanel() !== 'shield') throw new Error('Filter list choices are not available');
        // Refusals throw here; the off-thread rebuild publishes its own progress.
        void this.updater.setListEnabled(command.name, command.enabled); break;
"""),
# --- trusted UI ------------------------------------------------------------------------------
('src/ui/index.html', '    <p id="lists-status" class="muted" role="status"></p>\n',
 '''    <p id="lists-status" class="muted" role="status"></p>
    <details id="filter-lists" hidden>
      <summary>Filter lists</summary>
      <div id="list-choices"></div>
      <p class="muted">A list that is off is not used or downloaded. Changes apply to new requests in this window and in private windows opened later; open pages are not reloaded. At least one ads or tracker list stays on; to browse one site without Shield, turn it off for that site instead.</p>
    </details>
'''),
('src/ui/browser.ts', "type BrowserState = import('../shared/browser').BrowserState;\n",
 "type BrowserState = import('../shared/browser').BrowserState;\ntype ListCatalogEntry = import('../shared/browser').ListCatalogEntry;\n"),
('src/ui/browser.ts', "  check.textContent = checking ? 'Checking…' : 'Check for list updates';",
 "  check.textContent = checking ? (lists?.operation === 'select' ? 'Applying list choice…' : 'Checking…') : 'Check for list updates';"),
('src/ui/browser.ts', "'Checking downloads the approved lists from easylist.to over HTTPS.",
 "'Checking downloads the approved lists that are on from easylist.to over HTTPS."),
('src/ui/browser.ts', "  ].filter(Boolean).join(' ');\n  if (opening) positionShield();",
 "  ].filter(Boolean).join(' ');\n  renderListChoices(state.listCatalog, checking || !lists?.available);\n  if (opening) positionShield();"),
('src/ui/browser.ts', "/** Shield state comes from the main process; OFF is never presented as protection. */\n",
 """/** Approved lists with provenance. Names and metadata stay plain text, never HTML. */
function renderListChoices(catalog: ListCatalogEntry[] | null, busy: boolean): void {
  element('filter-lists').hidden = !catalog?.length;
  if (!catalog) return;
  const balancedOn = catalog.filter((list) => !list.strictOnly && list.enabled).length;
  for (const list of catalog) {
    const id = `list-${list.name}`;
    let input = document.getElementById(id) as HTMLInputElement | null;
    if (!input) {
      const row = document.createElement('div'); row.className = 'list-choice';
      const label = document.createElement('label'); label.className = 'case-option';
      const box = document.createElement('input'); box.type = 'checkbox'; box.id = id;
      const meta = document.createElement('p'); meta.className = 'muted'; meta.id = `${id}-meta`;
      box.setAttribute('aria-describedby', meta.id);
      const name = list.name;
      box.addEventListener('change', () => { void command({ action: 'shield-list-enabled', name, enabled: box.checked }); });
      label.append(box, document.createElement('span')); row.append(label, meta); element('list-choices').append(row);
      input = box;
    }
    (input.nextElementSibling as HTMLElement).textContent = `${list.title} · ${list.purpose}${list.strictOnly ? ' · Strict mode only' : ''}`;
    input.checked = list.enabled;
    // The last ads/tracker list cannot be turned off; Off for this site is the scoped route.
    input.disabled = busy || list.enabled && !list.strictOnly && balancedOn <= 1;
    element(`${id}-meta`).textContent = `${list.enabled ? 'On' : 'Off'} · ${stamped(list.version)} (${list.origin}) · Source: ${list.source} · License: ${list.license} · ${list.attribution}`;
  }
}

/** Shield state comes from the main process; OFF is never presented as protection. */
"""),
('src/ui/permissions.css', "#site-permissions { margin: 12px 0; border-top: 1px solid #2d4147; padding-top: 10px; }\n#site-permissions summary { cursor: pointer; padding: 6px 0; }\n#site-permissions:not([open]) > :not(summary) { display: none; }\n#site-permissions p { overflow-wrap: anywhere; }",
 "#site-permissions, #filter-lists { margin: 12px 0; border-top: 1px solid #2d4147; padding-top: 10px; }\n#site-permissions summary, #filter-lists summary { cursor: pointer; padding: 6px 0; }\n#site-permissions:not([open]) > :not(summary), #filter-lists:not([open]) > :not(summary) { display: none; }\n#site-permissions p, #filter-lists p { overflow-wrap: anywhere; }\n.list-choice p { margin: 2px 0 10px 26px; }"),
# --- npm scripts ---------------------------------------------------------------------------
('package.json', '    "test:scheduled": "electron out/test/scheduled/run.js",\n',
 '    "test:scheduled": "electron out/test/scheduled/run.js",\n    "test:lists": "electron out/test/lists/run.js",\n'),
('package.json', 'npm run test:scheduled && npm run test:permissions', 'npm run test:scheduled && npm run test:lists && npm run test:permissions'),
# One shared engine-swap rule for main and native tests.
('src/main/preferences.ts', "import { siteOf } from './shield/site';\n",
 "import type { EngineSet } from './shield/filter-updates';\nimport { siteOf } from './shield/site';\n"),
('src/main/preferences.ts', "the saved choice is kept for when Strict is available again.`);\n}\n",
 """the saved choice is kept for when Strict is available again.`);
}

/**
 * Swap in a validated list set (update, rollback or list choice). Only references change.
 * A saved Strict choice returns as soon as Strict is available again.
 */
export function applyEngineSet(pipeline: { readonly protectionStatus: ShieldStatus | undefined; setMode(mode: ShieldMode): void;
  replaceEngines(balanced: EngineSet['balanced'], strict?: EngineSet['strict']): void }, store: PreferenceStore, set: EngineSet): void {
  pipeline.replaceEngines(set.balanced, set.strict);
  if (store.values.shieldMode === 'strict' && set.strict && pipeline.protectionStatus?.mode !== 'strict') pipeline.setMode('strict');
}
"""),
('src/main/main.ts', "import { applyShieldPreferences, PreferenceStore } from './preferences';",
 "import { applyEngineSet, applyShieldPreferences, PreferenceStore } from './preferences';"),
# Schema 4 is current now; the "newer build" fixture moves to schema 5.
('test/unit/preferences.test.ts', "JSON.stringify({ schema: 4, searchProvider: 'bing', newThing: true });",
 "JSON.stringify({ schema: 5, searchProvider: 'bing', newThing: true });"),
('test/unit/preferences.test.ts', "/newer VOID HORIZON \\(schema 4\\)/", "/newer VOID HORIZON \\(schema 5\\)/"),
('test/unit/preferences.test.ts', "the first save writes schema 3 and keeps schema 1 as the backup", "the first save writes schema 4 and keeps schema 1 as the backup"),
('test/scheduled/run.ts', "'utf8')) as { schema: number }).schema, 3);", "'utf8')) as { schema: number }).schema, 4);"),
('test/save-as/run.ts', "saves schema 3 and updates every window", "saves schema 4 and updates every window"),
]

# Existing expectations of the saved preference shape gain `disabledLists: []` and schema 4.
# Only lines asserting the complete schema-3 shape change; counts are checked before any
# write (including the hunks above), and reruns are no-ops.
MIGRATIONS = {'test/unit/preferences.test.ts': 11, 'test/preferences/run.ts': 1, 'test/save-as/run.ts': 1}
OLD, NEW = 'autoUpdateLists: false }', 'autoUpdateLists: false, disabledLists: [] }'
def read_lines(path):
    raw = path.read_bytes()
    return ('\r\n' if b'\r\n' in raw else '\n'), raw.decode('utf-8').replace('\r\n', '\n').split('\n')


pending = []
for relative, expected in MIGRATIONS.items():
    _, lines = read_lines(ROOT / relative)
    old = sum(1 for line in lines if OLD in line)
    done = sum(1 for line in lines if NEW in line)
    if old == 0 and done == expected:
        continue
    if old != expected or done != 0:
        print(f'Phase 3l migrations: ABORT, nothing written. {relative}: {old} schema-3 lines, {done} migrated (expected {expected}).', file=sys.stderr)
        sys.exit(1)
    pending.append(ROOT / relative)
apply('Phase 3l list controls', HUNKS)
# Re-read after the hunks above so their edits to the same files are kept.
for path in pending:
    newline, lines = read_lines(path)
    lines = [line.replace(OLD, NEW).replace('schema: 3,', 'schema: 4,') if OLD in line else line for line in lines]
    temporary = path.with_name(path.name + '.patch-tmp')
    temporary.write_bytes(newline.join(lines).encode('utf-8'))
    os.replace(temporary, path)
    print(f'  {path.relative_to(ROOT).as_posix()}: preference shape migrated')
print(f'Phase 3l migrations: {len(pending)} file(s) migrated, {len(MIGRATIONS) - len(pending)} already present')
