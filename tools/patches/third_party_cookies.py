"""Opt-in third-party cookie blocking (experimental), owner-approved 2026-10-11.

Preferences schema 5 adds `blockThirdPartyCookies` (default off). main.ts loads
preferences before app ready and applies the choice as Chromium's process-wide
`--test-third-party-cookie-phaseout` switch (src/main/cookie-policy.ts). The Shield
panel shows the saved choice and whether this launch actually blocks; a change applies
at the next launch. Private windows show the launch state read-only.
"""
import os
import sys

from patchlib import ROOT, apply

HUNKS = [
# --- preferences schema 5 ------------------------------------------------------
('src/main/preferences.ts', " * - Schema 4 adds the owner's filter list choices (`disabledLists`); older files keep",
 " * - Schema 5 adds opt-in third-party cookie blocking (`blockThirdPartyCookies`), off for\n *   older files. It is applied at launch (see cookie-policy.ts).\n * - Schema 4 adds the owner's filter list choices (`disabledLists`); older files keep"),
('src/main/preferences.ts', "export const PREFERENCES_SCHEMA = 4;", "export const PREFERENCES_SCHEMA = 5;"),
('src/main/preferences.ts', "const KEYS = [...KEYS_V3, 'disabledLists'];",
 "const KEYS_V4 = [...KEYS_V3, 'disabledLists'];\nconst KEYS = [...KEYS_V4, 'blockThirdPartyCookies'];"),
('src/main/preferences.ts', "  readonly disabledLists: readonly string[];\n}",
 "  readonly disabledLists: readonly string[];\n  /** Opt-in third-party cookie blocking (schema 5), applied at the next launch. */\n  readonly blockThirdPartyCookies: boolean;\n}"),
('src/main/preferences.ts', "freeze('duckduckgo', 'balanced', [], false, false, []);", "freeze('duckduckgo', 'balanced', [], false, false, [], false);"),
('src/main/preferences.ts', "autoUpdateLists: boolean, disabledLists: readonly string[]): Preferences {",
 "autoUpdateLists: boolean, disabledLists: readonly string[], blockThirdPartyCookies: boolean): Preferences {"),
('src/main/preferences.ts', "autoUpdateLists, disabledLists: Object.freeze([...disabledLists]) });",
 "autoUpdateLists, disabledLists: Object.freeze([...disabledLists]), blockThirdPartyCookies });"),
('src/main/preferences.ts', "record['schema'] === 3 ? KEYS_V3 : KEYS).includes(key)",
 "record['schema'] === 3 ? KEYS_V3 : record['schema'] === 4 ? KEYS_V4 : KEYS).includes(key)"),
('src/main/preferences.ts', "  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true, auto === true, [...lists].sort()), problems };",
 "  const cookies = (record['schema'] as number) < 5 ? false : record['blockThirdPartyCookies'];\n"
 "  if (typeof cookies !== 'boolean') problems.push('third-party cookie choice reset to off');\n"
 "  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true, auto === true, [...lists].sort(), cookies === true), problems };"),
('src/main/preferences.ts', "    if (!Array.isArray(next.disabledLists) ||",
 "    if (typeof next.blockThirdPartyCookies !== 'boolean') throw new Error('Invalid third-party cookie choice');\n    if (!Array.isArray(next.disabledLists) ||"),
('src/main/preferences.ts', "next.autoUpdateLists, [...new Set(next.disabledLists)].sort());",
 "next.autoUpdateLists, [...new Set(next.disabledLists)].sort(), next.blockThirdPartyCookies);"),
('src/main/preferences.ts', "disabledLists: this.current.disabledLists },",
 "disabledLists: this.current.disabledLists, blockThirdPartyCookies: this.current.blockThirdPartyCookies },"),
# --- shared state and IPC --------------------------------------------------------
('src/shared/browser.ts', "  | { action: 'download-ask' | 'shield-auto-update'; enabled: boolean }",
 "  | { action: 'download-ask' | 'shield-auto-update' | 'block-third-party-cookies'; enabled: boolean }"),
('src/shared/browser.ts', "    case 'download-ask': case 'shield-auto-update':\n",
 "    case 'download-ask': case 'shield-auto-update': case 'block-third-party-cookies':\n"),
('src/shared/browser.ts', "  listCatalog: ListCatalogEntry[] | null;\n}",
 "  listCatalog: ListCatalogEntry[] | null;\n  /** Third-party cookie blocking: the saved choice (normal profile) and this launch's actual state. */\n  cookies: { available: boolean; saved: boolean; active: boolean };\n}"),
# --- launch order ------------------------------------------------------------------
('src/main/main.ts', "import { applyAppHardening } from './hardening';\n",
 "import { applyThirdPartyCookiePolicy } from './cookie-policy';\nimport { applyAppHardening } from './hardening';\n"),
('src/main/main.ts', "let windows: BrowserWindows | undefined;\n",
 "let windows: BrowserWindows | undefined;\nlet preferenceStore: PreferenceStore | undefined;\n"),
('src/main/main.ts', "  applyAppHardening();\n  registerUiScheme();\n",
 "  applyAppHardening();\n  registerUiScheme();\n"
 "  // Normal-profile preferences load before app ready: the third-party cookie choice is a\n"
 "  // process-wide Chromium switch, and they also apply before any window or navigation.\n"
 "  preferenceStore = PreferenceStore.open(app.getPath('userData'));\n"
 "  applyThirdPartyCookiePolicy(preferenceStore.values.blockThirdPartyCookies);\n"),
('src/main/main.ts', "  // Normal-profile preferences load before Shield, so turned-off lists are never parsed,\n  // and apply before any window or navigation.\n  const preferences = PreferenceStore.open(app.getPath('userData'));\n",
 "  // Loaded before app ready (above), so turned-off lists are never parsed either.\n  const preferences = preferenceStore!;\n"),
# --- shell -------------------------------------------------------------------------
('src/main/browser-shell.ts', "import { installUiProtocol } from './ui-protocol';\n",
 "import { installUiProtocol } from './ui-protocol';\nimport { thirdPartyCookiesBlocked } from './cookie-policy';\n"),
('src/main/browser-shell.ts', "listCatalog: this.updater?.catalog ?? null,",
 "listCatalog: this.updater?.catalog ?? null,\n"
 "      cookies: { available: this.profile.kind === 'normal' && this.preferences !== undefined, saved: this.preferences?.values.blockThirdPartyCookies ?? false, active: thirdPartyCookiesBlocked() },"),
('src/main/browser-shell.ts', "      case 'shield-list-enabled':\n",
 """      case 'block-third-party-cookies':
        if (!this.preferences || this.profile.kind !== 'normal' || this.openPanel() !== 'shield') throw new Error('Cookie choices are not available');
        // A process-wide Chromium switch: saved now, applied at the next launch. Nothing reloads.
        this.preferences.update({ blockThirdPartyCookies: command.enabled }); break;
      case 'shield-list-enabled':
"""),
# --- trusted UI ------------------------------------------------------------------------
('src/ui/index.html', '    <p id="mode-note" class="muted"></p>\n',
 '    <p id="mode-note" class="muted"></p>\n'
 '    <label id="cookie-row" class="case-option"><input id="cookie-block" type="checkbox" aria-describedby="cookie-status"> Block third-party cookies (experimental)</label>\n'
 '    <p id="cookie-status" class="muted" role="status"></p>\n'),
('src/ui/browser.ts', "  const toggle = element<HTMLButtonElement>('panel-toggle');\n",
 """  renderCookies(state.cookies);
  const toggle = element<HTMLButtonElement>('panel-toggle');
"""),
('src/ui/browser.ts', "/** Approved lists with provenance. Names and metadata stay plain text, never HTML. */\n",
 """/** The saved choice and what this launch actually does are shown separately; nothing is implied. */
function renderCookies(cookies: BrowserState['cookies']): void {
  const box = element<HTMLInputElement>('cookie-block');
  box.checked = cookies.available ? cookies.saved : cookies.active;
  box.disabled = !cookies.available;
  const effect = 'Embedded sites on other domains get no cookies, which can break embedded sign-ins, comments or payment frames. There are no per-site exceptions; turn it off and restart if a site breaks.';
  element('cookie-status').textContent = !cookies.available
    ? `${cookies.active ? 'On' : 'Off'} for this launch, as chosen in the normal window.`
    : cookies.active && cookies.saved ? `On in every window since this launch. ${effect}`
    : cookies.saved ? `Takes effect after you restart VOID HORIZON, in every window. ${effect}`
    : cookies.active ? 'Still on until you restart VOID HORIZON.'
    : 'Off. Embedded sites can use their cookies; their other site storage is already kept separate per site you visit.';
}

/** Approved lists with provenance. Names and metadata stay plain text, never HTML. */
"""),
('src/ui/browser.ts', "element('auto-update').addEventListener('change', (event) => {\n",
 """element('cookie-block').addEventListener('change', (event) => {
  void command({ action: 'block-third-party-cookies', enabled: (event.target as HTMLInputElement).checked });
});
element('auto-update').addEventListener('change', (event) => {
"""),
# --- npm scripts -------------------------------------------------------------------------
('package.json', '    "test:permissions": "electron out/test/permissions/run.js",\n',
 '    "test:permissions": "electron out/test/permissions/run.js",\n    "test:cookies": "node scripts/test-cookies.mjs",\n'),
('package.json', 'npm run test:lists && npm run test:permissions && ', 'npm run test:lists && npm run test:permissions && npm run test:cookies && '),
# --- schema-version expectations in existing tests ----------------------------------------
('test/unit/preferences.test.ts', "JSON.stringify({ schema: 5, searchProvider: 'bing', newThing: true });",
 "JSON.stringify({ schema: 6, searchProvider: 'bing', newThing: true });"),
('test/unit/preferences.test.ts', "/newer VOID HORIZON \\(schema 5\\)/", "/newer VOID HORIZON \\(schema 6\\)/"),
('test/unit/preferences.test.ts', "the first save writes schema 4 and keeps schema 1 as the backup", "the first save writes schema 5 and keeps schema 1 as the backup"),
('test/scheduled/run.ts', "'utf8')) as { schema: number }).schema, 4);", "'utf8')) as { schema: number }).schema, 5);"),
('test/save-as/run.ts', "saves schema 4 and updates every window", "saves schema 5 and updates every window"),
('test/unit/list-selection.test.ts', "{ ...v3, schema: 4, disabledLists: ['easyprivacy', 'fanboy-annoyance'] }",
 "{ ...v3, schema: 5, disabledLists: ['easyprivacy', 'fanboy-annoyance'], blockThirdPartyCookies: false }"),
]

# Saved-shape assertions gain `blockThirdPartyCookies: false` and schema 5. Counts are
# checked before any write; the hunks above are applied first and kept on rewrite.
MIGRATIONS = {'test/unit/preferences.test.ts': 11, 'test/preferences/run.ts': 1, 'test/save-as/run.ts': 1}
OLD, NEW = 'disabledLists: [] }', 'disabledLists: [], blockThirdPartyCookies: false }'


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
        print(f'3P cookie migrations: ABORT, nothing written. {relative}: {old} schema-4 lines, {done} migrated (expected {expected}).', file=sys.stderr)
        sys.exit(1)
    pending.append(ROOT / relative)
apply('Third-party cookie opt-in', HUNKS)
for path in pending:
    newline, lines = read_lines(path)
    lines = [line.replace(OLD, NEW).replace('schema: 4,', 'schema: 5,') if OLD in line else line for line in lines]
    temporary = path.with_name(path.name + '.patch-tmp')
    temporary.write_bytes(newline.join(lines).encode('utf-8'))
    os.replace(temporary, path)
    print(f'  {path.relative_to(ROOT).as_posix()}: preference shape migrated')
print(f'3P cookie migrations: {len(pending)} file(s) migrated, {len(MIGRATIONS) - len(pending)} already present')
