"""Phase 1b: wire the bundled, hash-verified Shield baseline into startup and the UI.

- main.ts: initializeShield() replaces the empty list; failure asks Quit / Browse
  without protection (default Quit).
- Shared ShieldStatus in BrowserState; BrowserShell requires the real status.
- UI renders On + list names/dates, or OFF in a warning style. No static claims.
- Tests: shell checks for On/OFF rendering; spike checks $redirect behaviour.
New modules (baseline.ts, startup.ts, unit tests) are created as new files.
"""
from patchlib import apply

MAIN = 'src/main/main.ts'
SHARED = 'src/shared/browser.ts'
SHELL = 'src/main/browser-shell.ts'
HTML = 'src/ui/index.html'
UI = 'src/ui/browser.ts'
CSS = 'src/ui/browser.css'
SHELL_TEST = 'test/shell/run.ts'
SPIKE = 'test/spike/run.ts'
SERVER = 'test/fixtures/server.ts'

apply('Phase 1b Shield baseline', [
    # --- main process startup -------------------------------------------------
    (MAIN,
     "/** VOID HORIZON — Phase 1a trusted browser shell. */\n",
     "/** VOID HORIZON — trusted browser shell with the bundled Horizon Shield baseline. */\n"),
    (MAIN,
     "import { app } from 'electron';\n",
     "import { app, dialog } from 'electron';\n"),
    (MAIN,
     "import { HorizonShield } from './shield/shield';\n",
     "import { initializeShield } from './shield/startup';\n"),
    (MAIN,
     "  await app.whenReady();\n"
     "  // No real-world lists until Phase 1b; the UI explicitly reports this.\n"
     "  const shield = HorizonShield.fromLists([]);\n"
     "  installCosmeticIpc(isWebsiteTab);\n"
     "  const root = path.join(__dirname, '..', '..', '..');\n"
     "  const shell = new BrowserShell(root, createNormalProfile(shield));\n",
     "  await app.whenReady();\n"
     "  const root = path.join(__dirname, '..', '..', '..');\n"
     "  // Bundled, hash-verified lists; no network. A failure needs an explicit choice (default: quit).\n"
     "  const startup = await initializeShield(root, (error) => dialog.showMessageBoxSync({\n"
     "    type: 'error', title: 'VOID HORIZON', message: 'Horizon Shield could not load its filter lists.',\n"
     "    detail: `${error}\\n\\nIf you continue, ads and trackers will not be blocked in this session.`,\n"
     "    buttons: ['Quit', 'Browse without protection'], defaultId: 0, cancelId: 0, noLink: true,\n"
     "  }) === 1);\n"
     "  if (!startup) { app.quit(); return; }\n"
     "  installCosmeticIpc(isWebsiteTab);\n"
     "  const shell = new BrowserShell(root, createNormalProfile(startup.shield), startup.status);\n"),
    # --- shared state -----------------------------------------------------------
    (SHARED,
     "export interface BrowserState {\n"
     "  tabs: TabState[]; activeId: number | null; message: string; provider: SearchProvider;\n"
     "}\n",
     "export interface ShieldListInfo { title: string; version: string }\n"
     "/** Actual protection state. 'unprotected' only after an explicit user choice at startup. */\n"
     "export interface ShieldStatus { state: 'active' | 'unprotected'; lists: ShieldListInfo[]; detail: string }\n"
     "export interface BrowserState {\n"
     "  tabs: TabState[]; activeId: number | null; message: string; provider: SearchProvider; shield: ShieldStatus;\n"
     "}\n"),
    # --- shell --------------------------------------------------------------------
    (SHELL,
     "import { STATE_CHANNEL, UI_URL, type BrowserCommand, type BrowserState, type SearchProvider } from '../shared/browser';\n",
     "import { STATE_CHANNEL, UI_URL, type BrowserCommand, type BrowserState, type SearchProvider, type ShieldStatus } from '../shared/browser';\n"),
    (SHELL,
     "const DEFAULT_MESSAGE = 'Phase 1a development preview';\n",
     "const DEFAULT_MESSAGE = 'Development preview';\n"),
    (SHELL,
     "  constructor(root: string, private readonly profile: BrowsingProfile) {\n",
     "  constructor(root: string, private readonly profile: BrowsingProfile, private readonly shieldStatus: ShieldStatus) {\n"),
    (SHELL,
     "      activeId: this.tabs.active?.id ?? null, provider: this.provider,\n",
     "      activeId: this.tabs.active?.id ?? null, provider: this.provider, shield: this.shieldStatus,\n"),
    # --- trusted UI -----------------------------------------------------------------
    (HTML,
     '<span class="shield">Horizon Shield · No lists loaded</span><span id="message" role="status">Phase 1a development preview</span>',
     '<span id="shield" class="shield">Horizon Shield</span><span id="message" role="status">Development preview</span>'),
    (HTML,
     '<p class="notice">Development preview. Real filter lists arrive in Phase 1b.<br>Horizon Shield currently blocks nothing.</p>',
     '<p id="shield-notice" class="notice">Development preview.</p>'),
    (UI,
     "  element<HTMLSelectElement>('provider').value = state.provider;\n",
     "  element<HTMLSelectElement>('provider').value = state.provider;\n"
     "  renderShield(state.shield);\n"),
    (UI,
     "address.addEventListener('input', () => {",
     "/** Shield state comes from the main process; OFF is never presented as protection. */\n"
     "function renderShield(shield: BrowserState['shield']): void {\n"
     "  const names = shield.lists.map((list) => list.title).join(' + ');\n"
     "  const dated = (version: string): string => /^\\d{8}/.test(version) ? `${version.slice(0, 4)}-${version.slice(4, 6)}-${version.slice(6, 8)}` : version;\n"
     "  const dates = [...new Set(shield.lists.map((list) => dated(list.version)))].join(', ');\n"
     "  const active = shield.state === 'active';\n"
     "  const label = element('shield');\n"
     "  label.textContent = active ? `Horizon Shield · On · ${names}` : 'Horizon Shield · OFF · filter lists failed to load';\n"
     "  label.classList.toggle('off', !active);\n"
     "  element('shield-notice').textContent = active\n"
     "    ? `Development preview. Horizon Shield blocks ads and trackers with the bundled ${names} lists (dated ${dates}). Lists are not updated automatically yet, and per-site exceptions are not available yet.`\n"
     "    : `Horizon Shield is OFF for this session: ${shield.detail} Ads and trackers are not blocked.`;\n"
     "}\n"
     "\n"
     "address.addEventListener('input', () => {"),
    (CSS,
     ".shield{color:#e6bd78}",
     ".shield{color:#6fe3c8}.shield.off{color:#ff8a80;font-weight:600}"),
    # --- shell tests ----------------------------------------------------------------
    (SHELL_TEST,
     "import { type BrowserCommand, type BrowserState } from '../../src/shared/browser';\n",
     "import { type BrowserCommand, type BrowserState, type ShieldStatus } from '../../src/shared/browser';\n"),
    (SHELL_TEST,
     "  const shell = new BrowserShell(ROOT, profile);\n",
     "  const fixtureStatus: ShieldStatus = { state: 'active', lists: [{ title: 'Test-only fixture', version: 'test' }], detail: '' };\n"
     "  const shell = new BrowserShell(ROOT, profile, fixtureStatus);\n"),
    (SHELL_TEST,
     "    assert.equal(await evaluate(ui, \"document.querySelector('.shield').textContent\"), 'Horizon Shield · No lists loaded');\n"
     "    pass('production UI reports zero bundled lists honestly');\n",
     "    assert.equal(await evaluate(ui, \"document.getElementById('shield').textContent\"), 'Horizon Shield · On · Test-only fixture');\n"
     "    assert.equal(await evaluate(ui, \"document.getElementById('shield').classList.contains('off')\"), false);\n"
     "    pass('UI shows the Shield lists reported by the main process');\n"),
    (SHELL_TEST,
     "    const raceShell = new BrowserShell(ROOT, profile);\n"
     "    await raceShell.open();\n",
     "    // This shell also renders an unprotected status (UI rendering only; its profile is the fixture one).\n"
     "    const raceShell = new BrowserShell(ROOT, profile, { state: 'unprotected', lists: [], detail: 'Test failure.' });\n"
     "    await raceShell.open();\n"
     "    const raceUi = raceShell.ui.webContents;\n"
     "    await wait(async () => evaluate<boolean>(raceUi, \"document.getElementById('shield').classList.contains('off')\"));\n"
     "    assert.equal(await evaluate(raceUi, \"document.getElementById('shield').textContent\"), 'Horizon Shield · OFF · filter lists failed to load');\n"
     "    assert.match(await evaluate<string>(raceUi, \"document.getElementById('shield-notice').textContent\"), /OFF for this session: Test failure\\. Ads and trackers are not blocked/);\n"
     "    pass('an unprotected session is shown as Shield OFF, never as protection');\n"),
    # --- spike: $redirect behaviour without bundled redirect resources -----------------
    (SERVER,
     "  '||cdn.localhost^*/scoped-frame.html$subdocument,domain=site.localhost',\n",
     "  '||cdn.localhost^*/scoped-frame.html$subdocument,domain=site.localhost',\n"
     "  '||cdn.localhost^*/surrogate.js$script,redirect=noopjs',\n"),
    (SERVER,
     "  'cdn/frame.html': (s, t) => `<!doctype html>\n",
     "  'site/surrogate.html': (s, t) => `<!doctype html>\n"
     "<html><head><meta charset=\"utf-8\"><title>surrogate</title>\n"
     "<script>window.__surrogate = 'pending';</script>\n"
     "<script src=\"${s.origin('cdn')}/surrogate.js?t=${t}\" onload=\"window.__surrogate = 'loaded'\" onerror=\"window.__surrogate = 'error'\"></script>\n"
     "</head><body>surrogate</body></html>`,\n"
     "\n"
     "  'cdn/frame.html': (s, t) => `<!doctype html>\n"),
    (SPIKE,
     "/** BUG-008: rule source is the requesting document (frame/initiator), not the referrer. */\n",
     "/** `$redirect`: never sent; Ghostery substitutes an empty data: resource (no named surrogates bundled). */\n"
     "async function scenarioRedirectSurrogate(ctx: Context): Promise<void> {\n"
     "  const scenario = 'redirect-surrogate';\n"
     "  const tab = ctx.tabs.createTab(ctx.normal);\n"
     "  await ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/surrogate.html?t=surrogate`);\n"
     "  await waitFor(async () => (await evalIn<string>(tab.contents, 'window.__surrogate')) !== 'pending', 3000);\n"
     "  const result = await evalIn<string>(tab.contents, 'window.__surrogate');\n"
     "  const seen = ctx.server.seen('surrogate', 'cdn').map((r) => r.path);\n"
     "  check(scenario, 'redirected script never reached server', !seen.includes('/surrogate.js'), seen.join(', ') || 'none');\n"
     "  check(scenario, 'empty surrogate delivered to the page (script onload fired)', result === 'loaded', result);\n"
     "  await ctx.tabs.closeTab(tab.id);\n"
     "}\n"
     "\n"
     "/** BUG-008: rule source is the requesting document (frame/initiator), not the referrer. */\n"),
    (SPIKE,
     "    ['source-context', scenarioSourceContext],\n",
     "    ['source-context', scenarioSourceContext],\n"
     "    ['redirect-surrogate', scenarioRedirectSurrogate],\n"),
])
