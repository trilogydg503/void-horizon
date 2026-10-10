"""Phase 2b part 2: manual Horizon Shield list updates with last-known-good rollback.

New files (written directly): src/main/shield/{engine-options,parse-worker,
parse-off-thread,filter-cache,filter-updates,update-transport}.ts and tests.
This script wires them into existing sources against inspected base ada63ff.
"""
from patchlib import apply

STARTUP_OLD = """import type { ShieldStatus } from '../../shared/browser';
import { loadBaseline } from './baseline';
import { HorizonShield } from './shield';

export interface ShieldStartup {
  readonly shield: HorizonShield;
  readonly status: ShieldStatus;
  readonly strict?: { readonly shield: HorizonShield; readonly status: ShieldStatus };
  readonly strictError?: string;
}

/** Returns undefined when the user declines to browse unprotected. */
export async function initializeShield(
  root: string,
  confirmUnprotected: (error: string) => boolean,
): Promise<ShieldStartup | undefined> {
  const baseline = await loadBaseline(root);
  let error: string;
  if (baseline.ok) {
    try {
      const shield = HorizonShield.fromLists(baseline.sources);
      const lists = baseline.lists.map((list) => ({ title: list.title, version: list.version }));
      // Optional Strict failure never drops the working Balanced baseline. Both engines
      // are built before browsing; selection only swaps an already-validated reference.
      const strictBaseline = await loadBaseline(root, { mode: 'strict' });
      let strict: ShieldStartup['strict'];
      let strictError = '';
      if (strictBaseline.ok) {
        try {
          strict = { shield: HorizonShield.fromLists(strictBaseline.sources), status: {
            state: 'active', mode: 'strict', strictAvailable: true, detail: '',
            lists: strictBaseline.lists.map((list) => ({ title: list.title, version: list.version })),
          } };
        } catch (failure: unknown) { strictError = `Strict filters could not be parsed: ${String(failure)}`; }
      } else strictError = strictBaseline.error;
      return { shield, strict, strictError, status: { state: 'active', mode: 'balanced',
        strictAvailable: strict !== undefined, strictError, lists, detail: '' } };
    } catch (engineError: unknown) {
      error = `The filter engine could not load the bundled lists (${engineError instanceof Error ? engineError.message : String(engineError)})`;
    }
  } else {
    error = baseline.error;
  }
  if (!confirmUnprotected(error)) return undefined;
  return { shield: HorizonShield.fromLists([]), status: { state: 'unprotected', lists: [], detail: error } };
}
"""

STARTUP_NEW = """import type { ShieldStatus } from '../../shared/browser';
import { type BaselineResult, loadBaseline } from './baseline';
import { FilterCache, type ListRecord } from './filter-cache';
import { enginesFromRecords } from './filter-updates';
import { HorizonShield } from './shield';

export interface ShieldStartup {
  readonly shield: HorizonShield;
  readonly status: ShieldStatus;
  readonly strict?: { readonly shield: HorizonShield; readonly status: ShieldStatus };
  readonly strictError?: string;
  /** Active lists (bundled or verified downloads); empty when unprotected. */
  readonly records: readonly ListRecord[];
  /** The bundled baseline: the floor for rollback. */
  readonly bundled: readonly ListRecord[];
  /** When the downloaded set in use was saved; '' for bundled lists. */
  readonly updatedAt: string;
  /** Why downloaded lists were not used, if they could not be. */
  readonly cacheNotice: string;
}

function records(result: Extract<BaselineResult, { ok: true }>): ListRecord[] {
  return result.lists.map((list, index) => ({
    name: list.name, title: list.title, url: list.url, strictOnly: list.strictOnly, version: list.version,
    sha256: list.sha256, origin: 'bundled', text: result.sources[index]!.text,
  }));
}

/**
 * Returns undefined when the user declines to browse unprotected. With `cacheDir`,
 * verified downloaded lists newer than the bundled ones are used; any cache problem
 * falls back to the previous downloaded set or the bundled lists, with a notice.
 */
export async function initializeShield(
  root: string,
  confirmUnprotected: (error: string) => boolean,
  { cacheDir }: { cacheDir?: string } = {},
): Promise<ShieldStartup | undefined> {
  const baseline = await loadBaseline(root);
  let error: string;
  if (baseline.ok) {
    try {
      // Optional Strict failure never drops the working Balanced baseline. Both engines
      // are built before browsing; selection only swaps an already-validated reference.
      const strictBaseline = await loadBaseline(root, { mode: 'strict' });
      const strictError = strictBaseline.ok ? '' : strictBaseline.error;
      const bundled = records(strictBaseline.ok ? strictBaseline : baseline);
      const cached = cacheDir === undefined ? { records: bundled, notice: '', updatedAt: '' } : new FilterCache(cacheDir).load(bundled);
      let selected = cached;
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
        records: selected.records, bundled, updatedAt: selected.updatedAt, cacheNotice: selected.notice };
    } catch (engineError: unknown) {
      error = `The filter engine could not load the bundled lists (${engineError instanceof Error ? engineError.message : String(engineError)})`;
    }
  } else {
    error = baseline.error;
  }
  if (!confirmUnprotected(error)) return undefined;
  return { shield: HorizonShield.fromLists([]), status: { state: 'unprotected', lists: [], detail: error },
    records: [], bundled: [], updatedAt: '', cacheNotice: '' };
}
"""

apply('phase2b_list_updates', [
    # Engine: one shared configuration; accept engines parsed by the update worker.
    ('src/main/shield/shield.ts', "import { ElectronBlocker, Request } from './ghostery';\n",
     "import { ENGINE_OPTIONS } from './engine-options';\nimport { ElectronBlocker, Request } from './ghostery';\n"),
    ('src/main/shield/shield.ts',
     "    const engine = ElectronBlocker.parse(text, {\n"
     "      loadNetworkFilters: true,\n"
     "      loadCosmeticFilters: true,\n"
     "      loadGenericCosmeticsFilters: true,\n"
     "      enableMutationObserver: true,\n"
     "      loadCSPFilters: true,\n"
     "    });\n"
     "    return new HorizonShield(engine, sources.map((source) => source.name));\n  }\n",
     "    const engine = ElectronBlocker.parse(text, ENGINE_OPTIONS);\n"
     "    return new HorizonShield(engine, sources.map((source) => source.name));\n  }\n\n"
     "  /** An engine parsed by the update worker with the same ENGINE_OPTIONS (byte-identical). */\n"
     "  static fromSerialized(bytes: Uint8Array, lists: readonly string[]): HorizonShield {\n"
     "    return new HorizonShield(ElectronBlocker.deserialize(bytes), [...lists]);\n  }\n"),

    # Pipeline: swap engines for an update or rollback without touching hooks or pages.
    ('src/main/shield/pipeline.ts',
     "  /** Mode state is shared by windows of this profile, separate from private profiles. */\n",
     "  /**\n"
     "   * Replace the engines after a list update or rollback. Only references change: the\n"
     "   * registered webRequest listeners, sessions, exceptions and pages are untouched, and\n"
     "   * nothing reloads. The selected mode is kept when the new set still offers it.\n"
     "   */\n"
     "  replaceEngines(balanced: { shield: HorizonShield; status: ShieldStatus }, strict?: { shield: HorizonShield; status: ShieldStatus }): void {\n"
     "    if (this.currentStatus?.state !== 'active' || this.catalog === undefined) throw new Error('Horizon Shield is not active');\n"
     "    const mode: ShieldMode = this.currentStatus.mode === 'strict' && strict !== undefined ? 'strict' : 'balanced';\n"
     "    const strictAvailable = strict !== undefined;\n"
     "    this.catalog = { balanced: { shield: balanced.shield, status: { ...balanced.status, mode: 'balanced', strictAvailable } }, strict };\n"
     "    const selected = mode === 'strict' && strict !== undefined ? strict : this.catalog.balanced;\n"
     "    this.shield = selected.shield;\n"
     "    this.currentStatus = { ...selected.status, mode, strictAvailable };\n"
     "    for (const observer of this.modeObservers) { try { observer(); } catch { /* UI cannot affect protection. */ } }\n"
     "  }\n\n"
     "  /** Mode state is shared by windows of this profile, separate from private profiles. */\n"),

    ('src/main/shield/startup.ts', STARTUP_OLD, STARTUP_NEW),

    # Shared types: list origin, update state and the two new commands.
    ('src/shared/browser.ts', "  | { action: 'state' | 'new-tab' | 'back' | 'forward' | 'reload' | 'stop' }\n",
     "  | { action: 'state' | 'new-tab' | 'back' | 'forward' | 'reload' | 'stop' | 'shield-lists-check' | 'shield-lists-revert' }\n"),
    ('src/shared/browser.ts', "    case 'state': case 'new-tab': case 'back': case 'forward': case 'reload': case 'stop':\n",
     "    case 'state': case 'new-tab': case 'back': case 'forward': case 'reload': case 'stop': case 'shield-lists-check': case 'shield-lists-revert':\n"),
    ('src/shared/browser.ts', "export interface ShieldListInfo { title: string; version: string }\n",
     "export interface ShieldListInfo { title: string; version: string; origin?: 'bundled' | 'downloaded' }\n"
     "/** Manual list updates (Shield panel). */\n"
     "export interface ListUpdateState {\n"
     "  status: 'idle' | 'checking' | 'updated' | 'current' | 'failed' | 'reverted';\n"
     "  /** A complete sentence for the Shield panel; never claims more than happened. */\n"
     "  detail: string;\n"
     "  /** ISO time of the last finished check, or ''. */\n"
     "  checkedAt: string;\n"
     "  /** ISO time the downloaded set in use was saved, or '' for bundled lists. */\n"
     "  updatedAt: string;\n"
     "  canRevert: boolean;\n"
     "  /** False while Shield is unprotected for this session. */\n"
     "  available: boolean;\n"
     "}\n"),
    ('src/shared/browser.ts', "  preferences: PreferencesState;\n}",
     "  preferences: PreferencesState;\n  /** Null when this window has no list updater (tests, private windows). */\n  lists: ListUpdateState | null;\n}"),

    # Shell: start/revert updates without holding IPC open; publish their state.
    ('src/main/browser-shell.ts', "import type { PreferenceStore } from './preferences';\n",
     "import type { PreferenceStore } from './preferences';\nimport type { FilterUpdater } from './shield/filter-updates';\n"),
    ('src/main/browser-shell.ts', "    private readonly preferences?: PreferenceStore) {\n",
     "    private readonly preferences?: PreferenceStore, private readonly updater?: FilterUpdater) {\n"),
    ('src/main/browser-shell.ts',
     "      preferences: { saved: this.preferences?.persistent ?? false, notice: this.preferences?.notice ?? '' },\n",
     "      preferences: { saved: this.preferences?.persistent ?? false, notice: this.preferences?.notice ?? '' },\n"
     "      lists: this.updater?.state ?? null,\n"),
    ('src/main/browser-shell.ts', "      case 'shield-panel': this.setPanel(command.open); break;\n",
     "      // Downloads take seconds: start them and publish progress, never hold the IPC call open.\n"
     "      case 'shield-lists-check': if (!this.updater) throw new Error('List updates are not available'); void this.updater.check(); break;\n"
     "      case 'shield-lists-revert': if (!this.updater) throw new Error('List updates are not available'); void this.updater.revert(); break;\n"
     "      case 'shield-panel': this.setPanel(command.open); break;\n"),
    ('src/main/browser-shell.ts', "  private publish(): void {\n",
     "  /** Re-send state after a change outside this window (list updates). */\n"
     "  refresh(): void { this.publish(); }\n\n"
     "  private publish(): void {\n"),

    # Startup wiring: cache-aware Shield, then a manual updater on a cookie-less session.
    ('src/main/main.ts', "import { app, dialog } from 'electron';\n", "import { app, dialog, session } from 'electron';\n"),
    ('src/main/main.ts', "import { installCosmeticIpc } from './shield/cosmetics';\n",
     "import { installCosmeticIpc } from './shield/cosmetics';\nimport { FilterCache } from './shield/filter-cache';\nimport { FilterUpdater } from './shield/filter-updates';\n"),
    ('src/main/main.ts', "import { initializeShield } from './shield/startup';\n",
     "import { initializeShield } from './shield/startup';\nimport { electronTransport } from './shield/update-transport';\n"),
    ('src/main/main.ts',
     "  // Bundled, hash-verified lists; no network. A failure needs an explicit choice (default: quit).\n"
     "  const startup = await initializeShield(root, (error) => dialog.showMessageBoxSync({\n",
     "  // Bundled or previously downloaded, hash-verified lists; no network at startup.\n"
     "  // A failure needs an explicit choice (default: quit).\n"
     "  const cacheDir = path.join(app.getPath('userData'), 'filters');\n"
     "  const startup = await initializeShield(root, (error) => dialog.showMessageBoxSync({\n"),
    ('src/main/main.ts', "  }) === 1);\n  if (!startup) { app.quit(); return; }\n",
     "  }) === 1, { cacheDir });\n  if (!startup) { app.quit(); return; }\n"),
    ('src/main/main.ts',
     "  applyShieldPreferences(profile, preferences);\n"
     "  const opened = new BrowserShell(root, profile, startup.status, preferences);\n",
     "  applyShieldPreferences(profile, preferences);\n"
     "  // Manual list updates only: approved HTTPS sources, in a dedicated in-memory session.\n"
     "  const updater = new FilterUpdater({\n"
     "    cache: new FilterCache(cacheDir), transport: electronTransport(session.fromPartition('horizon-list-updates')),\n"
     "    records: startup.records, bundled: startup.bundled, updatedAt: startup.updatedAt,\n"
     "    available: startup.status.state === 'active', startupNotice: startup.cacheNotice, strictError: startup.strictError,\n"
     "    apply: (set) => profile.pipeline.replaceEngines(set.balanced, set.strict), onChange: () => shell?.refresh(),\n"
     "  });\n"
     "  const opened = new BrowserShell(root, profile, startup.status, preferences, updater);\n"),

    # Trusted UI: list origins, a check button, rollback and honest status.
    ('src/ui/index.html', '    <p id="panel-lists" class="muted"></p>\n',
     '    <p id="panel-lists" class="muted"></p>\n'
     '    <div class="panel-row"><button id="lists-check" type="button">Check for list updates</button><button id="lists-revert" type="button" hidden>Use previous lists</button></div>\n'
     '    <p id="lists-status" class="muted" role="status"></p>\n'),
    ('src/ui/browser.ts',
     "Lists are not updated automatically yet. Use the Horizon Shield button to turn it off for one site.`\n",
     "Lists change only when you choose Check for list updates in the Shield panel. Use the Horizon Shield button to turn it off for one site.`\n"),
    ('src/ui/browser.ts',
     "    ? `Lists: ${shield.lists.map((list) => `${list.title} ${dated(list.version)}`).join(', ')} · bundled, not updated automatically`\n",
     "    ? `Lists: ${shield.lists.map((list) => `${list.title} ${stamped(list.version)} (${list.origin === 'downloaded' ? 'downloaded' : 'bundled'})`).join(', ')}`\n"),
    # List versions are UTC minute stamps; same-day updates must be distinguishable.
    ('src/ui/browser.ts',
     "const dated = (version: string): string => /^\\d{8}/.test(version) ? `${version.slice(0, 4)}-${version.slice(4, 6)}-${version.slice(6, 8)}` : version;\n",
     "const dated = (version: string): string => /^\\d{8}/.test(version) ? `${version.slice(0, 4)}-${version.slice(4, 6)}-${version.slice(6, 8)}` : version;\n"
     "const stamped = (version: string): string => /^\\d{12}$/.test(version) ? `${dated(version)} ${version.slice(8, 10)}:${version.slice(10, 12)} UTC` : dated(version);\n"),
    ('src/ui/browser.ts', "  element('prefs-note').textContent = state.preferences.notice;\n",
     "  element('prefs-note').textContent = state.preferences.notice;\n"
     "  const lists = state.lists;\n"
     "  const checking = lists?.status === 'checking';\n"
     "  const check = element<HTMLButtonElement>('lists-check');\n"
     "  check.hidden = lists === null;\n"
     "  check.disabled = !lists?.available || checking;\n"
     "  check.textContent = checking ? 'Checking…' : 'Check for list updates';\n"
     "  const revert = element<HTMLButtonElement>('lists-revert');\n"
     "  revert.hidden = !lists?.canRevert;\n"
     "  revert.disabled = checking;\n"
     "  element('lists-status').textContent = lists === null ? '' : [lists.detail,\n"
     "    lists.checkedAt ? `Last checked ${new Date(lists.checkedAt).toLocaleString()}.` : '',\n"
     "    'Checking downloads the approved lists from easylist.to over HTTPS. No browsing data is sent; the server sees an ordinary download request.',\n"
     "  ].filter(Boolean).join(' ');\n"),
    ('src/ui/browser.ts', "element('panel-reload').addEventListener('click', () => { void command({ action: 'reload' }); });\n",
     "element('panel-reload').addEventListener('click', () => { void command({ action: 'reload' }); });\n"
     "element('lists-check').addEventListener('click', () => { void command({ action: 'shield-lists-check' }); });\n"
     "element('lists-revert').addEventListener('click', () => { void command({ action: 'shield-lists-revert' }); });\n"),

    # Guard: the core engine is imported only by the parse worker.
    ('test/unit/hook-ownership.test.ts',
     "test('the Ghostery package is imported only through shield/ghostery.ts', () => {\n"
     "  assert.deepEqual(filesMatching(/from '@ghostery\\/adblocker-electron'/), ['src/main/shield/ghostery.ts']);\n});",
     "test('the Ghostery package is imported only through shield/ghostery.ts', () => {\n"
     "  assert.deepEqual(filesMatching(/from '@ghostery\\/adblocker-electron'/), ['src/main/shield/ghostery.ts']);\n});\n\n"
     "test('the core engine is used only by the off-thread list parser', () => {\n"
     "  assert.deepEqual(filesMatching(/from '@ghostery\\/adblocker'/), ['src/main/shield/parse-worker.ts']);\n});\n\n"
     "test('list updates use only the update transport for network access', () => {\n"
     "  assert.deepEqual(filesMatching(/\\bnet\\s*\\.\\s*(request|fetch)\\s*\\(/), ['src/main/shield/update-transport.ts']);\n});"),

    ('package.json', '    "test:instance": "node out/test/instance/run.js",\n',
     '    "test:instance": "node out/test/instance/run.js",\n    "test:updates": "electron out/test/updates/run.js",\n'),
    ('package.json', '&& npm run test:instance",', '&& npm run test:updates && npm run test:instance",'),
])
