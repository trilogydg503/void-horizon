"""Opt-in scheduled checks, schema-3 migration, status and BUG-033 completion time."""
from patchlib import apply, ROOT

hunks = [
('src/main/preferences.ts', ' *   and is not rewritten on load; the first save writes schema 2 and keeps the schema-1 file\n *   as `preferences.backup.json`. Older builds treat schema 2 as newer and leave it untouched.', ' *   and is not rewritten on load. Schema 3 preserves the earlier choices; first save\n *   writes schema 3 and backs up the original. Older builds leave schema 3 untouched.'),
('src/main/shield/filter-updates.ts', '  /** Swap engines in every pipeline; must not touch hooks, tabs or media. */', '  /** Publish the validated engine catalog; must not touch hooks, tabs or media. */'),
('package.json', '    "test:updates": "electron out/test/updates/run.js",', '    "test:updates": "electron out/test/updates/run.js",\n    "test:scheduled": "electron out/test/scheduled/run.js",'),
('package.json', 'npm run test:updates && npm run test:library', 'npm run test:updates && npm run test:scheduled && npm run test:library'),
('src/main/preferences.ts', 'export const PREFERENCES_SCHEMA = 2;', 'export const PREFERENCES_SCHEMA = 3;'),
('src/main/preferences.ts', "const KEYS = [...KEYS_V1, 'askDownloadDestination'];", "const KEYS_V2 = [...KEYS_V1, 'askDownloadDestination'];\nconst KEYS = [...KEYS_V2, 'autoUpdateLists'];"),
('src/main/preferences.ts', '  readonly askDownloadDestination: boolean;', '  readonly askDownloadDestination: boolean;\n  /** Explicit opt-in to application-wide daily approved-list checks (schema 3). */\n  readonly autoUpdateLists: boolean;'),
('src/main/preferences.ts', "freeze('duckduckgo', 'balanced', [], false);", "freeze('duckduckgo', 'balanced', [], false, false);"),
('src/main/preferences.ts', 'askDownloadDestination: boolean): Preferences {', 'askDownloadDestination: boolean, autoUpdateLists: boolean): Preferences {'),
('src/main/preferences.ts', 'siteExceptions: Object.freeze([...siteExceptions]), askDownloadDestination });', 'siteExceptions: Object.freeze([...siteExceptions]), askDownloadDestination, autoUpdateLists });'),
('src/main/preferences.ts', '(legacy ? KEYS_V1 : KEYS).includes(key)', "(legacy ? KEYS_V1 : record['schema'] === 2 ? KEYS_V2 : KEYS).includes(key)"),
('src/main/preferences.ts', '  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true), problems };', "  const auto = (record['schema'] as number) < 3 ? false : record['autoUpdateLists'];\n  if (typeof auto !== 'boolean') problems.push('automatic list checks reset to off');\n  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true, auto === true), problems };"),
('src/main/preferences.ts', "    if (typeof next.askDownloadDestination !== 'boolean') throw new Error('Invalid download choice');", "    if (typeof next.askDownloadDestination !== 'boolean') throw new Error('Invalid download choice');\n    if (typeof next.autoUpdateLists !== 'boolean') throw new Error('Invalid automatic update choice');"),
('src/main/preferences.ts', 'sites, next.askDownloadDestination);', 'sites, next.askDownloadDestination, next.autoUpdateLists);'),
('src/main/preferences.ts', 'askDownloadDestination: this.current.askDownloadDestination },', 'askDownloadDestination: this.current.askDownloadDestination, autoUpdateLists: this.current.autoUpdateLists },'),
('src/main/preferences.ts', ' * - Schema 2 (Phase 3d) adds', ' * - Schema 3 adds opt-in automatic list checks, off for older files. Loading never\n *   rewrites an older valid file; its first save backs it up before migration.\n * - Schema 2 (Phase 3d) adds'),
('src/shared/browser.ts', "  | { action: 'download-ask'; enabled: boolean }", "  | { action: 'download-ask' | 'shield-auto-update'; enabled: boolean }"),
('src/shared/browser.ts', "/** Manual list updates (Shield panel). */", "export interface ListScheduleState {\n  enabled: boolean; available: boolean; nextCheckAt: string; lastSuccessAt: string; lastAttemptAt: string; detail: string;\n}\n/** Manual and scheduled list updates (Shield panel). */"),
('src/shared/browser.ts', "  status: 'idle' | 'checking' | 'updated' | 'current' | 'failed' | 'reverted';", "  status: 'idle' | 'checking' | 'updated' | 'current' | 'failed' | 'reverted';\n  operation?: 'check' | 'rollback';"),
('src/shared/browser.ts', '  lists: ListUpdateState | null;', '  lists: ListUpdateState | null;\n  listSchedule: ListScheduleState | null;'),
('src/shared/browser.ts', "    case 'download-ask':", "    case 'download-ask': case 'shield-auto-update':"),
('src/shared/browser.ts', "return { action: 'download-ask', enabled: record['enabled'] };", "return { action: record['action'], enabled: record['enabled'] };"),
('src/main/shield/filter-updates.ts', ' * Manual Horizon Shield list updates.', ' * Manual and scheduled Horizon Shield list updates.'),
('src/main/shield/filter-updates.ts', '  private current: ListUpdateState;', '  private current: ListUpdateState;\n  private readonly observers = new Set<(state: ListUpdateState) => void>();'),
('src/main/shield/filter-updates.ts', '  get active(): readonly ListRecord[] { return this.records; }', '  get active(): readonly ListRecord[] { return this.records; }\n  addObserver(observer: (state: ListUpdateState) => void): () => void {\n    this.observers.add(observer); return () => { this.observers.delete(observer); };\n  }'),
('src/main/shield/filter-updates.ts', "this.set({ status: 'checking', detail: `Checking", "this.set({ status: 'checking', operation: 'check', detail: `Checking"),
('src/main/shield/filter-updates.ts', '      const now = this.now();\n      const downloaded', '      const downloaded'),
('src/main/shield/filter-updates.ts', "this.set({ status: 'current', checkedAt: now.toISOString(),", "this.set({ status: 'current', checkedAt: this.now().toISOString(),"),
('src/main/shield/filter-updates.ts', '      // Persist first, so', '      const now = this.now(); // Timestamp the validated set being saved, not download start.\n      // Persist first, so'),
('src/main/shield/filter-updates.ts', "this.set({ status: 'updated', checkedAt: now.toISOString(),", "this.set({ status: 'updated', checkedAt: this.now().toISOString(),"),
('src/main/shield/filter-updates.ts', "this.set({ status: 'checking', detail: 'Restoring", "this.set({ status: 'checking', operation: 'rollback', detail: 'Restoring"),
('src/main/shield/filter-updates.ts', '    this.current = { ...this.current, ...change };\n    this.options.onChange();', '    this.current = { ...this.current, ...change };\n    for (const observer of this.observers) observer(this.state);\n    this.options.onChange();'),
('src/main/browser-shell.ts', "import { RequestInspector }", "import type { FilterSchedule } from './shield/filter-schedule';\nimport { RequestInspector }"),
('src/main/browser-shell.ts', 'windows: { openPrivate?: () => Promise<void> }', 'windows: { openPrivate?: () => Promise<void>; schedule?: FilterSchedule }'),
('src/main/browser-shell.ts', '      lists: this.updater?.state ?? null,', '      lists: this.updater?.state ?? null, listSchedule: this.windows.schedule?.state ?? null,'),
('src/main/browser-shell.ts', "      case 'shield-lists-check':", "      case 'shield-auto-update':\n        if (!this.windows.schedule || this.profile.kind !== 'normal' || command.enabled && !this.windows.schedule.state.available) throw new Error('Automatic checks are unavailable');\n        this.preferences?.update({ autoUpdateLists: command.enabled });\n        this.windows.schedule.setEnabled(command.enabled); break;\n      case 'shield-lists-check':"),
('src/main/browser-windows.ts', "import type { FilterUpdater }", "import type { FilterSchedule } from './shield/filter-schedule';\nimport type { FilterUpdater }"),
('src/main/browser-windows.ts', 'preferences?: PreferenceStore; updater?: FilterUpdater; library?: Library;', 'preferences?: PreferenceStore; updater?: FilterUpdater; schedule?: FilterSchedule; library?: Library;'),
('src/main/browser-windows.ts', 'this.stores.savedSession, { openPrivate:', 'this.stores.savedSession, { schedule: this.stores.schedule, openPrivate:'),
('src/main/main.ts', 'BaseWindow, dialog, session', 'BaseWindow, dialog, powerMonitor, session'),
('src/main/main.ts', "import { FilterUpdater }", "import { FilterSchedule } from './shield/filter-schedule';\nimport { ScheduleStore } from './shield/schedule-store';\nimport { FilterUpdater }"),
('src/main/main.ts', '  // Manual list updates only:', '  // Manual/opt-in scheduled list updates:'),
('src/main/main.ts', '  windows = new BrowserWindows(root, profile, startup.status, { preferences, updater, library, savedSession,', "  const schedule = new FilterSchedule(updater, ScheduleStore.open(cacheDir), preferences.values.autoUpdateLists, () => windows?.refreshNormal());\n  const suspend = (): void => schedule.suspend(); const resume = (): void => schedule.resume();\n  powerMonitor.on('suspend', suspend); powerMonitor.on('resume', resume);\n  app.once('will-quit', () => { schedule.dispose(); powerMonitor.off('suspend', suspend); powerMonitor.off('resume', resume); });\n  windows = new BrowserWindows(root, profile, startup.status, { preferences, updater, schedule, library, savedSession,"),
('src/ui/index.html', '    <p id="lists-status"', '    <label id="auto-update-row" class="case-option" hidden><input id="auto-update" type="checkbox"> Check lists automatically (daily)</label>\n    <p id="schedule-status" class="muted" role="status"></p>\n    <p id="lists-status"'),
('src/ui/browser.ts', 'Lists change only when you choose Check for list updates in the Shield panel.', 'Check lists manually or enable automatic daily checks in the Shield panel.'),
('src/ui/browser.ts', '  const lists = state.lists;', "  const schedule = state.listSchedule;\n  element('auto-update-row').hidden = schedule === null;\n  element<HTMLInputElement>('auto-update').checked = schedule?.enabled ?? false;\n  element<HTMLInputElement>('auto-update').disabled = schedule === null || !schedule.available && !schedule.enabled;\n  element('schedule-status').textContent = schedule === null ? '' : [schedule.detail,\n    schedule.lastSuccessAt ? `Last successful check ${new Date(schedule.lastSuccessAt).toLocaleString()}.` : 'No successful check recorded.',\n    schedule.nextCheckAt ? `Next check ${new Date(schedule.nextCheckAt).toLocaleString()}.` : '',\n  ].filter(Boolean).join(' ');\n  const lists = state.lists;"),
('src/ui/browser.ts', "element('navigation').addEventListener", "element('auto-update').addEventListener('change', (event) => {\n  void command({ action: 'shield-auto-update', enabled: (event.target as HTMLInputElement).checked });\n});\nelement('navigation').addEventListener"),
('test/preferences/run.ts', "schema: 2, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['site.localhost'], askDownloadDestination: false", "schema: 3, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['site.localhost'], askDownloadDestination: false, autoUpdateLists: false"),
('test/save-as/run.ts', "schema: 2, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: true", "schema: 3, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: true, autoUpdateLists: false"),
('test/save-as/run.ts', 'saves schema 2 and updates every window', 'saves schema 3 and updates every window'),
]
# Enumerate unique exact assertion lines in the existing preferences regression.
# Older-schema input fixtures stay unchanged; only current-schema expectations move.
file = 'test/unit/preferences.test.ts'
for line in (ROOT / file).read_text(encoding='utf-8').splitlines():
    if 'assert.deepEqual(' in line and 'askDownloadDestination:' in line and 'autoUpdateLists:' not in line:
        changed = line.replace('schema: 2,', 'schema: 3,').replace('askDownloadDestination: false }', 'askDownloadDestination: false, autoUpdateLists: false }').replace('askDownloadDestination: true }', 'askDownloadDestination: true, autoUpdateLists: false }')
        hunks.append((file, line, changed))
hunks += [
(file, 'the first save writes schema 2 and keeps schema 1', 'the first save writes schema 3 and keeps schema 1'),
(file, "const future = JSON.stringify({ schema: 3,", "const future = JSON.stringify({ schema: 4,"),
(file, r'newer VOID HORIZON \(schema 3\)', r'newer VOID HORIZON \(schema 4\)'),
]
apply('Scheduled updates', hunks)
