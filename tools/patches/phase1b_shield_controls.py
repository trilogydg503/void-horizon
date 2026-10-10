"""Phase 1b: Shield controls — per-site exceptions, blocked counters, Shield panel.

- PolicyPipeline owns a per-profile SiteExceptions set. A request whose top-level
  document belongs to an excepted site skips network rules and $csp injection;
  cosmetics skip it too. Never reloads automatically (Audio is King).
- BrowserShell counts rule blocks per tab (reset when the tab starts loading a
  page) and per window, once per request ID, publishing in 200 ms batches.
- Typed, validated IPC: shield-site {id, enabled}, shield-panel {open}. The site is
  derived in the main process from the tab's URL, never taken from the UI.
- The toolbar Shield label is a button. While the panel is open the trusted UI view
  is raised above website views with a transparent backdrop.
New modules: shield/site.ts, shield/exceptions.ts, test/unit/site.test.ts.
"""
from patchlib import apply

PIPELINE = 'src/main/shield/pipeline.ts'
SOURCE = 'src/main/shield/source-context.ts'
COSMETICS = 'src/main/shield/cosmetics.ts'
SHARED = 'src/shared/browser.ts'
TABS = 'src/main/tabs.ts'
SHELL = 'src/main/browser-shell.ts'
HTML = 'src/ui/index.html'
UI = 'src/ui/browser.ts'
CSS = 'src/ui/browser.css'
UNIT = 'test/unit/browser.test.ts'
SHELL_TEST = 'test/shell/run.ts'

OLD_RENDER_SHIELD = (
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
)

NEW_RENDER_SHIELD = (
    "type TabView = BrowserState['tabs'][number];\n"
    "const dated = (version: string): string => /^\\d{8}/.test(version) ? `${version.slice(0, 4)}-${version.slice(4, 6)}-${version.slice(6, 8)}` : version;\n"
    "\n"
    "/** Shield state comes from the main process; OFF is never presented as protection. */\n"
    "function renderShield(state: BrowserState, active: TabView | undefined): void {\n"
    "  const shield = state.shield;\n"
    "  const names = shield.lists.map((list) => list.title).join(' + ');\n"
    "  const dates = [...new Set(shield.lists.map((list) => dated(list.version)))].join(', ');\n"
    "  const protecting = shield.state === 'active';\n"
    "  const site = active?.site ?? null;\n"
    "  const siteOff = protecting && site !== null && active?.shieldOff === true;\n"
    "  const label = element('shield');\n"
    "  label.textContent = !protecting ? 'Horizon Shield · OFF · filter lists failed to load'\n"
    "    : siteOff ? `Horizon Shield · Off for ${site}` : `Horizon Shield · On · ${names}`;\n"
    "  label.classList.toggle('off', !protecting);\n"
    "  label.classList.toggle('site-off', siteOff);\n"
    "  label.setAttribute('aria-expanded', String(state.panelOpen));\n"
    "  element('shield-notice').textContent = protecting\n"
    "    ? `Development preview. Horizon Shield blocks ads and trackers with the bundled ${names} lists (dated ${dates}). Lists are not updated automatically yet. Use the Horizon Shield button to turn it off for one site.`\n"
    "    : `Horizon Shield is OFF for this session: ${shield.detail} Ads and trackers are not blocked.`;\n"
    "\n"
    "  document.documentElement.classList.toggle('overlay', state.panelOpen);\n"
    "  element('backdrop').hidden = !state.panelOpen;\n"
    "  const panel = element('shield-panel');\n"
    "  const opening = panel.hidden && state.panelOpen;\n"
    "  panel.hidden = !state.panelOpen;\n"
    "  if (!state.panelOpen) return;\n"
    "  element('panel-state').textContent = !protecting ? `Off for this session: ${shield.detail}`\n"
    "    : site === null ? 'On. This tab has no website.'\n"
    "    : siteOff ? `Off for ${site}. You turned it off; other sites stay protected.` : `On for ${site}.`;\n"
    "  const toggle = element<HTMLButtonElement>('panel-toggle');\n"
    "  toggle.hidden = !protecting || site === null;\n"
    "  toggle.textContent = siteOff ? `Turn back on for ${site}` : `Turn off for ${site ?? ''}`;\n"
    "  element<HTMLButtonElement>('panel-reload').hidden = site === null;\n"
    "  element('panel-note').textContent = site === null ? '' : 'Changes apply to new requests right away. Reload to apply them to what this page already loaded.';\n"
    "  element('count-page').textContent = String(active?.blocked ?? 0);\n"
    "  element('count-total').textContent = String(state.blockedTotal);\n"
    "  element('panel-lists').textContent = protecting\n"
    "    ? `Lists: ${shield.lists.map((list) => `${list.title} ${dated(list.version)}`).join(', ')} · bundled, not updated automatically`\n"
    "    : 'No filter lists loaded.';\n"
    "  if (opening) {\n"
    "    const rect = label.getBoundingClientRect();\n"
    "    panel.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - panel.offsetWidth - 8))}px`;\n"
    "    (toggle.hidden ? panel : toggle).focus();\n"
    "  }\n"
    "}\n"
)

PANEL_CSS = (
    ".status .shield{padding:3px 9px;font-size:11px;color:#6fe3c8;background:#0f2420;border-color:#235048}"
    ".status .shield.site-off{color:#e6bd78;background:#2a2212;border-color:#5a4a22}"
    ".status .shield.off{color:#ff8a80;font-weight:600;background:#2a1414;border-color:#5a2a2a}"
    "html.overlay,html.overlay body{background:transparent}html.overlay main{visibility:hidden}"
    "#backdrop{position:fixed;inset:132px 0 0 0}"
    "#shield-panel{position:fixed;top:126px;left:12px;width:360px;max-width:calc(100vw - 16px);background:#0f1a21;color:#e8f2f3;"
    "border:1px solid #2d4147;border-radius:10px;padding:14px 16px;box-shadow:0 14px 40px rgba(0,0,0,.55);font-size:13px}"
    "#shield-panel:focus{outline:none}#shield-panel h2{margin:0 0 6px;font-size:14px;font-weight:600;color:#6fe3c8}"
    "#shield-panel p{margin:6px 0;line-height:1.45}.panel-row{display:flex;gap:8px;margin:10px 0}"
    ".muted{color:#a9bac1;font-size:12px}.counts{display:flex;gap:12px;margin:10px 0}"
    ".counts div{flex:1;background:#121e27;border-radius:6px;padding:8px}.counts dt{font-size:11px;color:#a9bac1}"
    ".counts dd{margin:2px 0 0;font-size:20px;font-variant-numeric:tabular-nums}[hidden]{display:none!important}"
)

apply('Phase 1b Shield controls', [
    # --- pipeline: per-profile exceptions ------------------------------------------
    (PIPELINE,
     "import type { HorizonShield, ShieldDecision } from './shield';\n",
     "import { SiteExceptions } from './exceptions';\n"
     "import type { HorizonShield, ShieldDecision } from './shield';\n"
     "import { siteOf } from './site';\n"
     "import { requestTopUrl, type TopDetails } from './source-context';\n"),
    (PIPELINE,
     "  readonly decision: ShieldDecision | { readonly action: 'error-blocked' | 'error-allowed' };\n",
     "  readonly decision:\n"
     "    | ShieldDecision\n"
     "    | { readonly action: 'error-blocked' | 'error-allowed' }\n"
     "    | { readonly action: 'exception'; readonly site: string };\n"),
    (PIPELINE,
     "  private readonly observers = new Set<RequestObserver>();\n",
     "  private readonly observers = new Set<RequestObserver>();\n"
     "  /** User-approved \"Off for this site\" exceptions for this session's profile. */\n"
     "  readonly exceptions = new SiteExceptions();\n"),
    (PIPELINE,
     "      pipeline.shield.onHeadersReceived(details, callback);\n",
     "      // A site exception also skips `$csp` injection for that site's documents.\n"
     "      if (pipeline.exceptedSite(details) !== undefined) callback({});\n"
     "      else pipeline.shield.onHeadersReceived(details, callback);\n"),
    (PIPELINE,
     "    try {\n"
     "      const shieldDecision = this.shield.decide(details);\n"
     "      decision = shieldDecision;\n"
     "      response =\n"
     "        shieldDecision.action === 'block'\n"
     "          ? { cancel: true }\n"
     "          : shieldDecision.action === 'redirect'\n"
     "            ? { redirectURL: shieldDecision.redirectURL }\n"
     "            : {};\n"
     "    } catch {\n",
     "    try {\n"
     "      const site = this.exceptedSite(details);\n"
     "      if (site !== undefined) {\n"
     "        decision = { action: 'exception', site };\n"
     "        response = {};\n"
     "      } else {\n"
     "        const shieldDecision = this.shield.decide(details);\n"
     "        decision = shieldDecision;\n"
     "        response =\n"
     "          shieldDecision.action === 'block'\n"
     "            ? { cancel: true }\n"
     "            : shieldDecision.action === 'redirect'\n"
     "              ? { redirectURL: shieldDecision.redirectURL }\n"
     "              : {};\n"
     "      }\n"
     "    } catch {\n"),
    (PIPELINE,
     "  private onBeforeRequest(details: Electron.OnBeforeRequestListenerDetails): Electron.CallbackResponse {\n",
     "  /** The excepted site a request belongs to (its top-level document; documents use their own URL). */\n"
     "  exceptedSite(details: { readonly url: string; readonly resourceType: string } & TopDetails): string | undefined {\n"
     "    if (this.exceptions.size === 0) return undefined;\n"
     "    const site = siteOf(details.resourceType === 'mainFrame' ? details.url : requestTopUrl(details));\n"
     "    return this.exceptions.has(site) ? site : undefined;\n"
     "  }\n"
     "\n"
     "  private onBeforeRequest(details: Electron.OnBeforeRequestListenerDetails): Electron.CallbackResponse {\n"),
    (SOURCE,
     "  return details.referrer;\n"
     "}\n",
     "  return details.referrer;\n"
     "}\n"
     "\n"
     "/** The fields read to find a request's top-level document; structural for unit tests. */\n"
     "export interface TopDetails {\n"
     "  readonly initiatorOrigin?: string | undefined;\n"
     "  readonly frame?: { readonly top?: { readonly url: string } | null } | null | undefined;\n"
     "}\n"
     "\n"
     "/**\n"
     " * URL of the top-level document a request belongs to, for per-site exceptions.\n"
     " * Falls back to the initiator (e.g. service workers). Unknown means no exception applies.\n"
     " */\n"
     "export function requestTopUrl(details: TopDetails): string {\n"
     "  try {\n"
     "    const url = details.frame?.top?.url;\n"
     "    if (url) return url;\n"
     "  } catch {\n"
     "    // The frame may already be gone.\n"
     "  }\n"
     "  return details.initiatorOrigin ?? '';\n"
     "}\n"),
    # --- cosmetics honour the exception -----------------------------------------------
    (COSMETICS,
     "import { PolicyPipeline } from './pipeline';\n",
     "import { PolicyPipeline } from './pipeline';\n"
     "import { siteOf } from './site';\n"),
    (COSMETICS,
     "    const pipeline = PolicyPipeline.forSession(event.sender.session);\n"
     "    if (pipeline === undefined) {\n"
     "      return;\n"
     "    }\n",
     "    const pipeline = PolicyPipeline.forSession(event.sender.session);\n"
     "    if (pipeline === undefined) {\n"
     "      return;\n"
     "    }\n"
     "    // \"Off for this site\": no cosmetic hiding on that site's pages.\n"
     "    if (pipeline.exceptions.has(siteOf(url))) {\n"
     "      return;\n"
     "    }\n"),
    # --- shared state and commands ------------------------------------------------------
    (SHARED,
     "  | { action: 'search-provider'; provider: SearchProvider };\n",
     "  | { action: 'search-provider'; provider: SearchProvider }\n"
     "  | { action: 'shield-site'; id: number; enabled: boolean }\n"
     "  | { action: 'shield-panel'; open: boolean };\n"),
    (SHARED,
     "  canGoBack: boolean; canGoForward: boolean;\n"
     "}\n",
     "  canGoBack: boolean; canGoForward: boolean;\n"
     "  /** Registrable site of the page; null for non-web pages. */\n"
     "  site: string | null; shieldOff: boolean;\n"
     "  /** Network requests blocked by a rule since this tab last started loading a page. */\n"
     "  blocked: number;\n"
     "}\n"),
    (SHARED,
     "  tabs: TabState[]; activeId: number | null; message: string; provider: SearchProvider; shield: ShieldStatus;\n"
     "}\n",
     "  tabs: TabState[]; activeId: number | null; message: string; provider: SearchProvider; shield: ShieldStatus;\n"
     "  /** Blocked requests in this window's tabs since launch. */\n"
     "  blockedTotal: number; panelOpen: boolean;\n"
     "}\n"),
    (SHARED,
     "    case 'search-provider':\n",
     "    case 'shield-site':\n"
     "      if (keys === 'action,enabled,id' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 && typeof record['enabled'] === 'boolean')\n"
     "        return { action: 'shield-site', id: record['id'] as number, enabled: record['enabled'] };\n"
     "      break;\n"
     "    case 'shield-panel':\n"
     "      if (keys === 'action,open' && typeof record['open'] === 'boolean') return { action: 'shield-panel', open: record['open'] };\n"
     "      break;\n"
     "    case 'search-provider':\n"),
    # --- tabs -------------------------------------------------------------------------------
    (TABS,
     "  get active(): Tab | undefined {\n",
     "  has(id: number): boolean {\n"
     "    return this.tabs.has(id);\n"
     "  }\n"
     "\n"
     "  get active(): Tab | undefined {\n"),
    # --- shell: counters, exception command, panel ------------------------------------------
    (SHELL,
     "import type { BrowsingProfile } from './profiles';\n",
     "import type { BrowsingProfile } from './profiles';\n"
     "import type { RequestDecisionEvent } from './shield/pipeline';\n"
     "import { siteOf } from './shield/site';\n"),
    (SHELL,
     "  private readonly unregister: () => void;\n",
     "  private readonly unregister: () => void;\n"
     "  private readonly blocked = new Map<number, number>();\n"
     "  private blockedTotal = 0;\n"
     "  private readonly counted = new Set<number>();\n"
     "  private readonly stopObserving: () => void;\n"
     "  private publishTimer: NodeJS.Timeout | undefined;\n"
     "  private panelOpen = false;\n"),
    (SHELL,
     "    this.window.contentView.addChildView(this.ui);\n",
     "    this.window.contentView.addChildView(this.ui);\n"
     "    // Transparent view so the Shield panel can float over the page while the UI is raised.\n"
     "    this.ui.setBackgroundColor('#00000000');\n"),
    (SHELL,
     "    this.unregister = registerUiOwner(this.ui.webContents, (command) => this.command(command));\n",
     "    this.unregister = registerUiOwner(this.ui.webContents, (command) => this.command(command));\n"
     "    this.stopObserving = profile.pipeline.addObserver((event) => this.observe(event));\n"),
    (SHELL,
     "      this.unregister(); this.tabs.dispose();\n",
     "      this.unregister(); this.stopObserving(); clearTimeout(this.publishTimer); this.tabs.dispose();\n"),
    (SHELL,
     "      tabs: this.tabs.all.map((tab) => ({\n"
     "        id: tab.id, title: tab.contents.getTitle().slice(0, 512), url: tab.contents.getURL(),\n"
     "        loading: tab.contents.isLoading(), audible: tab.contents.isCurrentlyAudible(),\n"
     "        canGoBack: tab.contents.navigationHistory.canGoBack(), canGoForward: tab.contents.navigationHistory.canGoForward(),\n"
     "      })),\n"
     "      activeId: this.tabs.active?.id ?? null, provider: this.provider, shield: this.shieldStatus,\n",
     "      tabs: this.tabs.all.map((tab) => {\n"
     "        const url = tab.contents.getURL();\n"
     "        const site = siteOf(url) ?? null;\n"
     "        return {\n"
     "          id: tab.id, title: tab.contents.getTitle().slice(0, 512), url,\n"
     "          loading: tab.contents.isLoading(), audible: tab.contents.isCurrentlyAudible(),\n"
     "          canGoBack: tab.contents.navigationHistory.canGoBack(), canGoForward: tab.contents.navigationHistory.canGoForward(),\n"
     "          site, shieldOff: this.profile.pipeline.exceptions.has(site ?? undefined), blocked: this.blocked.get(tab.id) ?? 0,\n"
     "        };\n"
     "      }),\n"
     "      activeId: this.tabs.active?.id ?? null, provider: this.provider, shield: this.shieldStatus,\n"
     "      blockedTotal: this.blockedTotal, panelOpen: this.panelIsOpen(),\n"),
    (SHELL,
     "    if (tab && (command.action === 'back' || command.action === 'forward' || command.action === 'reload')) this.messages.delete(tab.id);\n",
     "    if (tab && (command.action === 'back' || command.action === 'forward' || command.action === 'reload')) this.messages.delete(tab.id);\n"
     "    // Tab changes stack website views above the UI; close the panel first.\n"
     "    if (command.action === 'new-tab' || command.action === 'activate' || command.action === 'close' || command.action === 'navigate') this.setPanel(false);\n"),
    (SHELL,
     "      case 'search-provider': this.provider = command.provider; break;\n",
     "      case 'search-provider': this.provider = command.provider; break;\n"
     "      case 'shield-site': {\n"
     "        const target = this.tabs.all.find((item) => item.id === command.id);\n"
     "        if (!target) throw new Error('Tab does not belong to this window');\n"
     "        if (this.shieldStatus.state !== 'active') throw new Error('Horizon Shield is not active');\n"
     "        // The site is derived here from the tab's real URL, never taken from the UI.\n"
     "        const site = siteOf(target.contents.getURL());\n"
     "        if (site === undefined) throw new Error('This tab has no website');\n"
     "        // Applies to new requests; never reloads a page on its own (Audio is King).\n"
     "        this.profile.pipeline.exceptions.set(site, !command.enabled);\n"
     "        break;\n"
     "      }\n"
     "      case 'shield-panel': this.setPanel(command.open); break;\n"),
    (SHELL,
     "    for (const id of this.messages.keys()) if (!this.tabs.all.some((tab) => tab.id === id)) this.messages.delete(id);\n",
     "    for (const id of this.messages.keys()) if (!this.tabs.all.some((tab) => tab.id === id)) this.messages.delete(id);\n"
     "    for (const id of this.blocked.keys()) if (!this.tabs.has(id)) this.blocked.delete(id);\n"),
    (SHELL,
     "  private focusAddress(): void {\n",
     "  private schedulePublish(): void {\n"
     "    // Bursts of blocked requests are batched into one state update.\n"
     "    if (this.publishTimer !== undefined) return;\n"
     "    this.publishTimer = setTimeout(() => { this.publishTimer = undefined; this.publish(); }, 200);\n"
     "  }\n"
     "\n"
     "  /** Counts rule blocks once per request; a tab's count restarts when it starts loading a page. */\n"
     "  private observe(event: RequestDecisionEvent): void {\n"
     "    const id = event.webContentsId;\n"
     "    if (id === undefined || !this.tabs.has(id)) return;\n"
     "    if (event.resourceType === 'mainFrame') {\n"
     "      if (this.blocked.delete(id)) this.schedulePublish();\n"
     "      return;\n"
     "    }\n"
     "    if (event.decision.action !== 'block' || this.counted.has(event.requestId)) return;\n"
     "    this.counted.add(event.requestId);\n"
     "    if (this.counted.size > 4096) this.counted.delete(this.counted.values().next().value as number);\n"
     "    this.blocked.set(id, (this.blocked.get(id) ?? 0) + 1);\n"
     "    this.blockedTotal += 1;\n"
     "    this.schedulePublish();\n"
     "  }\n"
     "\n"
     "  private panelIsOpen(): boolean {\n"
     "    // A popup or new tab view added on top hides the panel; report what is actually visible.\n"
     "    if (this.panelOpen && this.window.contentView.children.at(-1) !== this.ui) this.panelOpen = false;\n"
     "    return this.panelOpen;\n"
     "  }\n"
     "\n"
     "  /** The panel is drawn by the trusted UI, so the UI view is raised above website views while open. */\n"
     "  private setPanel(open: boolean): void {\n"
     "    if (this.window.isDestroyed() || this.panelIsOpen() === open) return;\n"
     "    this.panelOpen = open;\n"
     "    if (open) {\n"
     "      this.window.contentView.addChildView(this.ui);\n"
     "      this.ui.webContents.focus();\n"
     "    } else {\n"
     "      this.window.contentView.addChildView(this.ui, 0);\n"
     "    }\n"
     "  }\n"
     "\n"
     "  private focusAddress(): void {\n"),
    # --- trusted UI ---------------------------------------------------------------------------
    (HTML,
     '<span id="shield" class="shield">Horizon Shield</span>',
     '<button id="shield" class="shield" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="shield-panel" title="Horizon Shield panel">Horizon Shield</button>'),
    (HTML,
     "  </header>\n",
     "  </header>\n"
     "  <div id=\"backdrop\" hidden></div>\n"
     "  <section id=\"shield-panel\" role=\"dialog\" aria-labelledby=\"panel-title\" tabindex=\"-1\" hidden>\n"
     "    <h2 id=\"panel-title\">Horizon Shield</h2>\n"
     "    <p id=\"panel-state\"></p>\n"
     "    <div class=\"panel-row\"><button id=\"panel-toggle\" type=\"button\"></button><button id=\"panel-reload\" type=\"button\">Reload page</button></div>\n"
     "    <p id=\"panel-note\" class=\"muted\"></p>\n"
     "    <dl class=\"counts\"><div><dt>Blocked on this page</dt><dd id=\"count-page\">0</dd></div><div><dt>Blocked in this window</dt><dd id=\"count-total\">0</dd></div></dl>\n"
     "    <p class=\"muted\">Counts network requests stopped by filter rules since the page started loading. Hidden page elements are not counted.</p>\n"
     "    <p id=\"panel-lists\" class=\"muted\"></p>\n"
     "  </section>\n"),
    (UI,
     "  renderShield(state.shield);\n",
     "  renderShield(state, active);\n"),
    (UI, OLD_RENDER_SHIELD, NEW_RENDER_SHIELD),
    (UI,
     "  if (event.key !== 'Escape') return;\n"
     "  const id = current?.activeId;\n",
     "  if (event.key !== 'Escape') return;\n"
     "  if (current?.panelOpen) { void command({ action: 'shield-panel', open: false }); return; }\n"
     "  const id = current?.activeId;\n"),
    (UI,
     "horizon.subscribe(render);\n",
     "const activeTab = (): TabView | undefined => current?.tabs.find((tab) => tab.id === current?.activeId);\n"
     "element('shield').addEventListener('click', () => { void command({ action: 'shield-panel', open: !current?.panelOpen }); });\n"
     "element('backdrop').addEventListener('click', () => { void command({ action: 'shield-panel', open: false }); });\n"
     "element('panel-toggle').addEventListener('click', () => {\n"
     "  const tab = activeTab();\n"
     "  if (tab) void command({ action: 'shield-site', id: tab.id, enabled: tab.shieldOff });\n"
     "});\n"
     "element('panel-reload').addEventListener('click', () => { void command({ action: 'reload' }); });\n"
     "horizon.subscribe(render);\n"),
    (CSS,
     ".shield{color:#6fe3c8}.shield.off{color:#ff8a80;font-weight:600}",
     PANEL_CSS),
    # --- unit tests -------------------------------------------------------------------------------
    (UNIT,
     "{ action: 'search-provider', provider: 'attacker' }])\n",
     "{ action: 'search-provider', provider: 'attacker' },\n"
     "    { action: 'shield-site', id: 1 }, { action: 'shield-site', id: 1, enabled: 'yes' }, { action: 'shield-site', id: 0, enabled: true },\n"
     "    { action: 'shield-site', id: 1, enabled: true, site: 'example.com' }, { action: 'shield-panel', open: 1 }, { action: 'shield-panel' }])\n"),
    (UNIT,
     "  assert.deepEqual(parseCommand({ action: 'navigate', input: 'hello' }), { action: 'navigate', input: 'hello' });\n",
     "  assert.deepEqual(parseCommand({ action: 'navigate', input: 'hello' }), { action: 'navigate', input: 'hello' });\n"
     "  assert.deepEqual(parseCommand({ action: 'shield-site', id: 2, enabled: false }), { action: 'shield-site', id: 2, enabled: false });\n"
     "  assert.deepEqual(parseCommand({ action: 'shield-panel', open: true }), { action: 'shield-panel', open: true });\n"),
    # --- shell regressions ------------------------------------------------------------------------
    (SHELL_TEST,
     "import { app, dialog, Menu, WebContentsView, type WebContents } from 'electron';\n",
     "import { app, dialog, Menu, session, WebContentsView, type WebContents } from 'electron';\n"),
    (SHELL_TEST,
     "import { createNormalProfile } from '../../src/main/profiles';\n",
     "import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';\n"),
    (SHELL_TEST,
     "    pass('new tabs inherit protection and their own status; activation reserves browser chrome');\n",
     "    pass('new tabs inherit protection and their own status; activation reserves browser chrome');\n"
     "\n"
     "    // Counters: a page's blocked count equals what an unprotected session actually sends.\n"
     "    const control = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: session.fromPartition('shell-unprotected-control') } });\n"
     "    shell.window.contentView.addChildView(control);\n"
     "    await control.webContents.loadURL(`${fixture.origin('site')}/basic.html?t=countctl`);\n"
     "    await delay(1500);\n"
     "    const expectedBlocked = fixture.seen('countctl', 'ads').length + fixture.seen('countctl', 'tracker').length;\n"
     "    shell.window.contentView.removeChildView(control);\n"
     "    control.webContents.close();\n"
     "    assert.ok(expectedBlocked >= 5, `negative control saw ${expectedBlocked}`);\n"
     "    await command({ action: 'activate', id: second.id });\n"
     "    const totalBefore = shell.state().blockedTotal;\n"
     "    const blockedOn = (id: number): number => shell.state().tabs.find((tab) => tab.id === id)?.blocked ?? -1;\n"
     "    await command({ action: 'navigate', input: `${fixture.origin('site')}/basic.html?t=count` });\n"
     "    await wait(() => blockedOn(second.id) === expectedBlocked).catch(() => undefined);\n"
     "    await delay(500);\n"
     "    assert.equal(blockedOn(second.id), expectedBlocked);\n"
     "    assert.equal(shell.state().blockedTotal - totalBefore, expectedBlocked);\n"
     "    assert.equal(fixture.seen('count', 'ads').length + fixture.seen('count', 'tracker').length, 0);\n"
     "    pass('per-page blocked count equals the requests an unprotected session sends; no duplicates');\n"
     "\n"
     "    // Per-site exception from the Shield panel: explicit, no automatic reload, playback continues.\n"
     "    await shell.tabs.navigate(first, `${fixture.origin('site')}/media.html?t=excmedia`);\n"
     "    await first.contents.executeJavaScript(\"window.__marker = 'kept'; document.querySelector('audio').play()\", true);\n"
     "    await wait(() => first.contents.isCurrentlyAudible());\n"
     "    await second.contents.executeJavaScript(\"window.__marker = 'kept'\");\n"
     "    await evaluate(ui, \"document.getElementById('shield').click()\");\n"
     "    await wait(() => shell.window.contentView.children.at(-1) === shell.ui);\n"
     "    await wait(async () => evaluate<boolean>(ui, \"!document.getElementById('shield-panel').hidden\"));\n"
     "    assert.equal(await evaluate(ui, \"document.getElementById('panel-state').textContent\"), 'On for site.localhost.');\n"
     "    assert.equal(await evaluate(ui, \"document.getElementById('count-page').textContent\"), String(expectedBlocked));\n"
     "    const audioBefore = await evaluate<number>(first.contents, \"document.querySelector('audio').currentTime\");\n"
     "    await evaluate(ui, \"document.getElementById('panel-toggle').click()\");\n"
     "    await wait(async () => evaluate<boolean>(ui, \"document.getElementById('shield').textContent === 'Horizon Shield · Off for site.localhost'\"));\n"
     "    assert.equal(profile.pipeline.exceptions.has('site.localhost'), true);\n"
     "    await delay(400);\n"
     "    assert.ok(await evaluate<number>(first.contents, \"document.querySelector('audio').currentTime\") > audioBefore);\n"
     "    assert.equal(await evaluate(first.contents, 'window.__marker'), 'kept');\n"
     "    assert.equal(await evaluate(second.contents, 'window.__marker'), 'kept');\n"
     "    pass('Shield panel turns protection off for one site without reloading or interrupting playback');\n"
     "\n"
     "    await evaluate(ui, \"document.getElementById('panel-reload').click()\");\n"
     "    await wait(() => fixture.seen('count', 'ads').length > 0 && !second.contents.isLoading());\n"
     "    await delay(800);\n"
     "    assert.equal(blockedOn(second.id), 0);\n"
     "    assert.notEqual(await evaluate(second.contents, \"getComputedStyle(document.getElementById('ad-banner')).display\"), 'none');\n"
     "    pass('after an explicit reload the excepted site loads its blocked requests and hidden elements');\n"
     "\n"
     "    await command({ action: 'new-tab' });\n"
     "    const other = shell.tabs.active!;\n"
     "    assert.equal(shell.window.contentView.children[0], shell.ui);\n"
     "    await command({ action: 'navigate', input: `${fixture.origin('cdn')}/frame.html?t=excother` });\n"
     "    await wait(() => !other.contents.isLoading() && other.contents.getURL().includes('excother'));\n"
     "    await delay(600);\n"
     "    assert.equal(fixture.seen('excother', 'ads').length, 0);\n"
     "    assert.ok(fixture.seen('excother', 'cdn').length > 0);\n"
     "    const privateProfile = createPrivateProfile(profile.pipeline.shieldEngine);\n"
     "    assert.equal(privateProfile.pipeline.exceptions.has('site.localhost'), false);\n"
     "    await disposePrivateProfile(privateProfile);\n"
     "    await command({ action: 'close', id: other.id });\n"
     "    pass('the exception is scoped: other sites and private profiles stay protected');\n"
     "\n"
     "    await command({ action: 'activate', id: second.id });\n"
     "    await evaluate(ui, \"document.getElementById('shield').click()\");\n"
     "    await wait(async () => evaluate<boolean>(ui, \"!document.getElementById('shield-panel').hidden\"));\n"
     "    assert.match(await evaluate<string>(ui, \"document.getElementById('panel-state').textContent\"), /^Off for site\\.localhost\\./);\n"
     "    await evaluate(ui, \"document.getElementById('panel-toggle').click()\");\n"
     "    await wait(() => !profile.pipeline.exceptions.has('site.localhost'));\n"
     "    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });\n"
     "    ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });\n"
     "    await wait(() => shell.window.contentView.children[0] === shell.ui);\n"
     "    await command({ action: 'navigate', input: `${fixture.origin('site')}/basic.html?t=restored` });\n"
     "    await wait(() => !second.contents.isLoading() && second.contents.getURL().includes('restored'));\n"
     "    await delay(800);\n"
     "    assert.equal(fixture.seen('restored', 'ads').length, 0);\n"
     "    assert.equal(await evaluate(ui, \"document.getElementById('shield').textContent\"), 'Horizon Shield · On · Test-only fixture');\n"
     "    await first.contents.executeJavaScript(\"document.querySelector('audio').pause()\");\n"
     "    pass('protection is restored from the panel; Escape closes the panel');\n"),
])
