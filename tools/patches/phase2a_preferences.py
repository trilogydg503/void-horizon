"""Phase 2a: saved normal-profile preferences (search provider, Shield mode, site exceptions).

New files (written directly): src/main/preferences.ts, test/unit/preferences.test.ts,
test/preferences/run.ts. This script wires them into existing sources against
inspected base 1ee90b0. Private profiles never receive a PreferenceStore.
"""
from patchlib import apply

apply('phase2a_preferences', [
    # Exceptions: expose a sorted snapshot for saving.
    ('src/main/shield/exceptions.ts',
     ' * protected. Session-only for now: normal-profile persistence arrives with\n'
     ' * profile storage (Phase 2), and private profiles never persist.\n',
     ' * protected. The normal profile saves them through `PreferenceStore`\n'
     ' * (`preferences.ts`); private profiles never persist.\n'),
    ('src/main/shield/exceptions.ts',
     '  get size(): number {\n    return this.sites.size;\n  }\n}',
     '  get size(): number {\n    return this.sites.size;\n  }\n\n'
     '  /** Sorted snapshot, for saving the normal profile\'s choices. */\n'
     '  list(): string[] {\n    return [...this.sites].sort();\n  }\n}'),

    # Shared state: whether choices are saved, and any recovery explanation.
    ('src/shared/browser.ts', 'export interface BrowserState {\n',
     'export interface PreferencesState {\n'
     '  /** True only while choices are actually written to the normal profile\'s file. */\n'
     '  saved: boolean;\n'
     '  /** Recovery or unavailability explanation; empty when there is nothing to report. */\n'
     '  notice: string;\n'
     '}\n'
     'export interface BrowserState {\n'),
    ('src/shared/browser.ts',
     '  downloads: DownloadState[]; downloadFolder: string; downloadsPanelOpen: boolean;\n}',
     '  downloads: DownloadState[]; downloadFolder: string; downloadsPanelOpen: boolean;\n'
     '  /** Normal-profile preference persistence; private windows never save. */\n'
     '  preferences: PreferencesState;\n}'),

    # Shell: read the saved provider, save explicit user choices, publish the state.
    ('src/main/browser-shell.ts', "import type { BrowsingProfile } from './profiles';\n",
     "import type { PreferenceStore } from './preferences';\nimport type { BrowsingProfile } from './profiles';\n"),
    ('src/main/browser-shell.ts',
     '  constructor(root: string, private readonly profile: BrowsingProfile, private readonly shieldStatus: ShieldStatus) {\n',
     '  constructor(root: string, private readonly profile: BrowsingProfile, private readonly shieldStatus: ShieldStatus,\n'
     '    private readonly preferences?: PreferenceStore) {\n'
     '    // Saved preferences belong to the normal profile only; private windows never read or write them.\n'
     "    if (preferences !== undefined && profile.kind !== 'normal') throw new Error('Private profiles never use saved preferences');\n"
     "    this.provider = preferences?.values.searchProvider ?? 'duckduckgo';\n"),
    ('src/main/browser-shell.ts',
     "      case 'search-provider': this.provider = command.provider; break;\n",
     "      case 'search-provider': this.provider = command.provider; this.preferences?.update({ searchProvider: command.provider }); break;\n"),
    ('src/main/browser-shell.ts',
     '        this.profile.pipeline.exceptions.set(site, !command.enabled);\n        break;\n',
     '        this.profile.pipeline.exceptions.set(site, !command.enabled);\n'
     '        this.preferences?.update({ siteExceptions: this.profile.pipeline.exceptions.list() });\n'
     '        break;\n'),
    ('src/main/browser-shell.ts',
     "      case 'shield-mode': this.profile.pipeline.setMode(command.mode); break;\n",
     "      case 'shield-mode': this.profile.pipeline.setMode(command.mode); this.preferences?.update({ shieldMode: command.mode }); break;\n"),
    ('src/main/browser-shell.ts',
     '      downloads: this.profile.downloads.list(this.downloadOwner), downloadFolder: this.profile.downloads.folder, downloadsPanelOpen: this.downloadsPanelOpen,\n',
     '      downloads: this.profile.downloads.list(this.downloadOwner), downloadFolder: this.profile.downloads.folder, downloadsPanelOpen: this.downloadsPanelOpen,\n'
     "      preferences: { saved: this.preferences?.persistent ?? false, notice: this.preferences?.notice ?? '' },\n"),

    # Startup ordering: load and apply before the first window or navigation.
    ('src/main/main.ts', "import { createNormalProfile } from './profiles';\n",
     "import { applyShieldPreferences, PreferenceStore } from './preferences';\nimport { createNormalProfile } from './profiles';\n"),
    ('src/main/main.ts',
     '  const profile = createNormalProfile(startup.shield);\n'
     '  profile.pipeline.configureModes(startup.status, startup.strict);\n'
     '  const shell = new BrowserShell(root, profile, startup.status);\n',
     '  // Normal-profile preferences load and apply before any window or navigation.\n'
     "  const preferences = PreferenceStore.open(app.getPath('userData'));\n"
     '  const profile = createNormalProfile(startup.shield);\n'
     '  profile.pipeline.configureModes(startup.status, startup.strict);\n'
     '  applyShieldPreferences(profile, preferences);\n'
     '  const shell = new BrowserShell(root, profile, startup.status, preferences);\n'),

    # Trusted UI: say truthfully whether choices are saved; show recovery notices.
    ('src/ui/index.html', '    <p id="panel-lists" class="muted"></p>\n  </section>',
     '    <p id="panel-lists" class="muted"></p>\n    <p id="prefs-note" class="muted" role="status"></p>\n  </section>'),
    ('src/ui/index.html', '<p id="shield-notice" class="notice">Development preview.</p></div></main>',
     '<p id="shield-notice" class="notice">Development preview.</p><p id="prefs-notice" class="notice" role="status" hidden></p></div></main>'),
    ('src/ui/browser.css', '[hidden]{display:none!important}', '#prefs-notice{margin-top:16px}[hidden]{display:none!important}'),
    ('src/ui/browser.ts',
     '    : `Horizon Shield is OFF for this session: ${shield.detail} Ads and trackers are not blocked.`;\n',
     '    : `Horizon Shield is OFF for this session: ${shield.detail} Ads and trackers are not blocked.`;\n'
     "  element('prefs-notice').textContent = state.preferences.notice;\n"
     "  element('prefs-notice').hidden = state.preferences.notice === '';\n"),
    ('src/ui/browser.ts', "  const mode = element<HTMLSelectElement>('shield-mode');\n",
     "  const saving = state.preferences.saved ? 'Saved for this profile.' : 'Applies to this profile for this run; not saved.';\n"
     "  const mode = element<HTMLSelectElement>('shield-mode');\n"),
    ('src/ui/browser.ts',
     "    ? 'Balanced blocks ads and trackers. Strict adds social widgets, popups and cookie-banner hiding. Hiding is not consent rejection; no consent buttons are clicked. Mode applies to this profile for this run.'\n",
     '    ? `Balanced blocks ads and trackers. Strict adds social widgets, popups and cookie-banner hiding. Hiding is not consent rejection; no consent buttons are clicked. ${saving}`\n'),
    ('src/ui/browser.ts',
     "  element('panel-note').textContent = site === null ? '' : 'Changes apply to new requests right away. Reload to apply them to what this page already loaded.';\n",
     "  element('panel-note').textContent = site === null ? '' : `Changes apply to new requests right away. Reload to apply them to what this page already loaded. ${state.preferences.saved ? 'Site choices are saved for this profile.' : 'Site choices last for this run only.'}`;\n"),
    ('src/ui/browser.ts', "    : 'No filter lists loaded.';\n",
     "    : 'No filter lists loaded.';\n  element('prefs-note').textContent = state.preferences.notice;\n"),

    # Scripts: the preferences suite joins the full chain.
    ('package.json', '    "test:strict": "electron out/test/strict/run.js",\n',
     '    "test:strict": "electron out/test/strict/run.js",\n    "test:preferences": "electron out/test/preferences/run.js",\n'),
    ('package.json', '&& npm run test:strict",', '&& npm run test:strict && npm run test:preferences",'),
])
