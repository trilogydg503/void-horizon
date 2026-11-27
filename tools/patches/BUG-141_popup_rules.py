"""BUG-141: EasyList's pop-up rules ($popup) never ran, so click-triggered ad pop-ups opened as tabs.

Ghostery 2.20.1 drops every `$popup` filter (unknown content type), including EasyList's adult
pop-up sections. Any click on a page let it open one pop-up to any web address.

This patch wires src/main/shield/popup-filters.ts (new file) into Horizon Shield:
- each HorizonShield gets a second, network-only engine of the lists' rewritten `$popup` rules,
  built on the main thread at startup and in the parse worker for list updates;
- PolicyPipeline.decidePopup judges a target against the opener's page, honours
  "Off for this site", reports a 'popup' decision to observers and fails closed;
- TabManager refuses matching window.open/new-tab targets before anything is created, and closes a
  pop-up whose later navigation or redirect matches before it commits its first page;
- the request inspector shows 'popup' entries; `npm run test:popups` joins `npm test`.

Run: python "tools\\patches\\BUG-141_popup_rules.py"  (idempotent)
"""
from patchlib import apply

ENGINE_OPTIONS = 'src/main/shield/engine-options.ts'
SHIELD = 'src/main/shield/shield.ts'
WORKER = 'src/main/shield/parse-worker.ts'
OFF_THREAD = 'src/main/shield/parse-off-thread.ts'
UPDATES = 'src/main/shield/filter-updates.ts'
PIPELINE = 'src/main/shield/pipeline.ts'
INSPECTOR = 'src/main/shield/inspector.ts'
TABS = 'src/main/tabs.ts'
PACKAGE = 'package.json'

apply('BUG-141 pop-up rules', [
    # Engine options shared by the main thread and the parse worker.
    (ENGINE_OPTIONS,
     "  loadCSPFilters: true,\n} as const;\n",
     "  loadCSPFilters: true,\n} as const;\n"
     "\n"
     "/** BUG-141: the pop-up engine holds rewritten `$popup` rules only (`popup-filters.ts`); nothing cosmetic. */\n"
     "export const POPUP_ENGINE_OPTIONS = {\n"
     "  loadNetworkFilters: true,\n"
     "  loadCosmeticFilters: false,\n"
     "  loadGenericCosmeticsFilters: false,\n"
     "  enableMutationObserver: false,\n"
     "  loadCSPFilters: false,\n"
     "} as const;\n"
     "\n"
     "/** One worker-parsed list set: the main engine and its pop-up engine, both serialized. */\n"
     "export interface ParsedEngine {\n"
     "  readonly main: Uint8Array;\n"
     "  readonly popups: Uint8Array;\n"
     "}\n"),

    # HorizonShield: a pop-up engine beside the main engine.
    (SHIELD,
     "import { ENGINE_OPTIONS } from './engine-options';\n",
     "import { ENGINE_OPTIONS, POPUP_ENGINE_OPTIONS, type ParsedEngine } from './engine-options';\n"),
    (SHIELD,
     "import { ElectronBlocker, Request } from './ghostery';\n",
     "import { ElectronBlocker, Request } from './ghostery';\n"
     "import { popupFilterText, popupRuleLabel } from './popup-filters';\n"),
    (SHIELD,
     "    private readonly engine: ElectronBlocker,\n"
     "    readonly lists: readonly string[],\n"
     "  ) {}\n",
     "    private readonly engine: ElectronBlocker,\n"
     "    readonly lists: readonly string[],\n"
     "    /** BUG-141: the lists' `$popup` rules, rewritten (`popup-filters.ts`). Pop-up targets only. */\n"
     "    private readonly popups: ElectronBlocker,\n"
     "  ) {}\n"),
    (SHIELD,
     "    const engine = ElectronBlocker.parse(text, ENGINE_OPTIONS);\n"
     "    return new HorizonShield(engine, sources.map((source) => source.name));\n",
     "    const engine = ElectronBlocker.parse(text, ENGINE_OPTIONS);\n"
     "    const popups = ElectronBlocker.parse(popupFilterText(text).text, POPUP_ENGINE_OPTIONS);\n"
     "    return new HorizonShield(engine, sources.map((source) => source.name), popups);\n"),
    (SHIELD,
     "  /** An engine parsed by the update worker with the same ENGINE_OPTIONS (byte-identical). */\n"
     "  static fromSerialized(bytes: Uint8Array, lists: readonly string[]): HorizonShield {\n"
     "    return new HorizonShield(ElectronBlocker.deserialize(bytes), [...lists]);\n"
     "  }\n",
     "  /** Engines parsed by the update worker with the same options (byte-identical). */\n"
     "  static fromSerialized(parsed: ParsedEngine, lists: readonly string[]): HorizonShield {\n"
     "    return new HorizonShield(ElectronBlocker.deserialize(parsed.main), [...lists], ElectronBlocker.deserialize(parsed.popups));\n"
     "  }\n"),
    (SHIELD,
     "  /** CSP injection for documents (engine `$csp` rules). */\n",
     "  /**\n"
     "   * BUG-141: may a pop-up or new tab open `url`? Judged by the lists' `$popup` rules against the\n"
     "   * opener's top-level page, so `third-party` and `domain=` keep their list meaning. Web URLs only;\n"
     "   * the caller applies the scheme policy first.\n"
     "   */\n"
     "  decidePopup(url: string, openerUrl: string): ShieldDecision {\n"
     "    const request = Request.fromRawDetails({ url, sourceUrl: openerUrl, type: 'sub_frame' });\n"
     "    const { match, redirect, filter } = this.popups.match(request);\n"
     "    return match || redirect !== undefined ? { action: 'block', rule: popupRuleLabel(filter?.toString()) } : { action: 'allow' };\n"
     "  }\n"
     "\n"
     "  /** CSP injection for documents (engine `$csp` rules). */\n"),

    # Parse worker: serialize both engines per set.
    (WORKER,
     "import { ENGINE_OPTIONS } from './engine-options';\n"
     "\n"
     "const sets = workerData as readonly (readonly string[])[];\n"
     "try {\n"
     "  const engines = sets.map((texts) => FiltersEngine.parse(texts.join('\\n'), ENGINE_OPTIONS).serialize());\n"
     "  parentPort?.postMessage({ ok: true, engines }, engines.map((bytes) => bytes.buffer as ArrayBuffer));\n",
     "import { ENGINE_OPTIONS, POPUP_ENGINE_OPTIONS, type ParsedEngine } from './engine-options';\n"
     "import { popupFilterText } from './popup-filters';\n"
     "\n"
     "const sets = workerData as readonly (readonly string[])[];\n"
     "try {\n"
     "  // BUG-141: each set also gets its pop-up engine, from the same text (popup-filters.ts).\n"
     "  const engines: ParsedEngine[] = sets.map((texts) => {\n"
     "    const text = texts.join('\\n');\n"
     "    return { main: FiltersEngine.parse(text, ENGINE_OPTIONS).serialize(),\n"
     "      popups: FiltersEngine.parse(popupFilterText(text).text, POPUP_ENGINE_OPTIONS).serialize() };\n"
     "  });\n"
     "  parentPort?.postMessage({ ok: true, engines },\n"
     "    engines.flatMap((engine) => [engine.main.buffer as ArrayBuffer, engine.popups.buffer as ArrayBuffer]));\n"),
    (OFF_THREAD,
     "import { Worker } from 'node:worker_threads';\n",
     "import { Worker } from 'node:worker_threads';\n"
     "import type { ParsedEngine } from './engine-options';\n"),
    (OFF_THREAD,
     "export function parseOffThread(sets: readonly (readonly string[])[], timeoutMs = 120_000): Promise<Uint8Array[]> {\n",
     "export function parseOffThread(sets: readonly (readonly string[])[], timeoutMs = 120_000): Promise<ParsedEngine[]> {\n"),
    (OFF_THREAD,
     "    function finish(error: Error | undefined, engines?: Uint8Array[]): void {\n",
     "    function finish(error: Error | undefined, engines?: ParsedEngine[]): void {\n"),
    (OFF_THREAD,
     "    worker.once('message', (message: { ok: boolean; engines?: Uint8Array[]; error?: string }) => {\n"
     "      if (message.ok && Array.isArray(message.engines) && message.engines.length === sets.length) finish(undefined, message.engines);\n",
     "    worker.once('message', (message: { ok: boolean; engines?: ParsedEngine[]; error?: string }) => {\n"
     "      if (message.ok && Array.isArray(message.engines) && message.engines.length === sets.length\n"
     "        && message.engines.every((engine) => engine?.main instanceof Uint8Array && engine.popups instanceof Uint8Array)) finish(undefined, message.engines);\n"),
    (UPDATES,
     "import { parseOffThread } from './parse-off-thread';\n",
     "import { parseOffThread } from './parse-off-thread';\n"
     "import type { ParsedEngine } from './engine-options';\n"),
    (UPDATES,
     "  readonly parse?: (sets: readonly (readonly string[])[]) => Promise<Uint8Array[]>;\n",
     "  readonly parse?: (sets: readonly (readonly string[])[]) => Promise<ParsedEngine[]>;\n"),
    (UPDATES,
     "    const shields = engines.map((bytes, index) => HorizonShield.fromSerialized(bytes, sets[index]!.map((source) => source.name)));\n",
     "    const shields = engines.map((parsed, index) => HorizonShield.fromSerialized(parsed, sets[index]!.map((source) => source.name)));\n"),

    # Pipeline: the pop-up decision, observed like a request.
    (PIPELINE,
     "const installed = new WeakMap<Session, PolicyPipeline>();\n",
     "const installed = new WeakMap<Session, PolicyPipeline>();\n"
     "/** BUG-141: pop-up decisions have no Chromium request id; negative ids never collide with real ones. */\n"
     "let popupSequence = 0;\n"),
    (PIPELINE,
     "  private onBeforeRequest(details: Electron.OnBeforeRequestListenerDetails): Electron.CallbackResponse {\n",
     "  /**\n"
     "   * BUG-141: must a pop-up or new tab to `url` be refused? The lists' `$popup` rules, judged against\n"
     "   * the opener's top-level page; \"Off for this site\" on the opener's site allows it. Observers see a\n"
     "   * 'popup' decision on the opener tab. An engine error refuses the pop-up (fail closed).\n"
     "   */\n"
     "  decidePopup(openerId: number, openerUrl: string, url: string): boolean {\n"
     "    let decision: RequestDecisionEvent['decision'];\n"
     "    try {\n"
     "      const site = this.exceptions.size === 0 ? undefined : siteOf(openerUrl);\n"
     "      decision = site !== undefined && this.exceptions.has(site) ? { action: 'exception', site } : this.shield.decidePopup(url, openerUrl);\n"
     "    } catch {\n"
     "      decision = { action: 'error-blocked' };\n"
     "    }\n"
     "    this.notify({ requestId: -(++popupSequence), webContentsId: openerId, url, resourceType: 'popup', decision, time: Date.now() });\n"
     "    return decision.action === 'block' || decision.action === 'error-blocked';\n"
     "  }\n"
     "\n"
     "  private onBeforeRequest(details: Electron.OnBeforeRequestListenerDetails): Electron.CallbackResponse {\n"),

    # Inspector: show pop-up decisions by their own type.
    (INSPECTOR,
     "'webSocket', 'other']);",
     "'webSocket', 'popup', 'other']);"),

    # TabManager: refuse matching targets; guard a pop-up until its first page.
    (TABS,
     "  restore: SavedTab | undefined;\n"
     "  restorePending: boolean;\n"
     "}\n",
     "  restore: SavedTab | undefined;\n"
     "  restorePending: boolean;\n"
     "  /**\n"
     "   * BUG-141: set on a pop-up until it commits its first web page. Its navigations and redirects meet the\n"
     "   * lists' `$popup` rules, judged against the opener's page. `approved` is the target already judged at open.\n"
     "   */\n"
     "  popupGuard: { readonly openerId: number; readonly openerUrl: string; approved: string | undefined } | undefined;\n"
     "}\n"),
    (TABS,
     "  readonly reason: 'user-activation' | 'no-user-activation' | 'scheme';\n",
     "  readonly reason: 'user-activation' | 'no-user-activation' | 'scheme' | 'shield';\n"),
    (TABS,
     "viewerGrant: 0, viewerGrantUrl: '', restore: undefined, restorePending: false };\n",
     "viewerGrant: 0, viewerGrantUrl: '', restore: undefined, restorePending: false, popupGuard: undefined };\n"),
    (TABS,
     "      tab.restore = undefined; tab.restorePending = false;\n"
     "      if (!(url === 'about:blank'",
     "      tab.restore = undefined; tab.restorePending = false;\n"
     "      if (url !== '' && url !== 'about:blank') tab.popupGuard = undefined;\n"
     "      if (!(url === 'about:blank'"),
    (TABS,
     "      if (!allowed) event.preventDefault();\n"
     "      // A gesture-opened loading popup",
     "      if (!allowed) event.preventDefault();\n"
     "      // BUG-141: a pop-up that has not committed a page yet meets `$popup` rules on each navigation.\n"
     "      else if (event.isMainFrame && this.blockPopupNavigation(tab, event.url)) event.preventDefault();\n"
     "      // A gesture-opened loading popup"),
    (TABS,
     "      if (event.isMainFrame && !isAllowedTopLevelNavigation(event.url) && !isSameOriginBlob(event.url, event.initiator?.origin ?? contents.mainFrame.origin)) {\n"
     "        event.preventDefault();\n"
     "      }\n",
     "      if (event.isMainFrame && !isAllowedTopLevelNavigation(event.url) && !isSameOriginBlob(event.url, event.initiator?.origin ?? contents.mainFrame.origin)) {\n"
     "        event.preventDefault();\n"
     "      } else if (event.isMainFrame && this.blockPopupNavigation(tab, event.url)) {\n"
     "        event.preventDefault(); // BUG-141: an ad hop redirecting a fresh pop-up.\n"
     "      }\n"),
    (TABS,
     "      reason = 'scheme';\n"
     "    }\n"
     "    const allowed = reason === 'user-activation';\n",
     "      reason = 'scheme';\n"
     "    } else if (isWebUrl(details.url) && opener.profile.pipeline.decidePopup(opener.id, opener.contents.getURL(), details.url)) {\n"
     "      // BUG-141: the lists' `$popup` rules. Nothing is created and no request is sent. The gesture is\n"
     "      // kept, so a real link the same click opens afterwards still meets the rules on its own.\n"
     "      reason = 'shield';\n"
     "    }\n"
     "    const allowed = reason === 'user-activation';\n"),
    (TABS,
     "          tab.viewerGrant = Date.now(); tab.viewerGrantUrl = details.url || 'about:blank';\n",
     "          tab.viewerGrant = Date.now(); tab.viewerGrantUrl = details.url || 'about:blank';\n"
     "          if (!blob) tab.popupGuard = { openerId: opener.id, openerUrl: opener.contents.getURL(), approved: isWebUrl(details.url) ? details.url : undefined };\n"),
    (TABS,
     "  private recordPopup(decision: PopupDecision): void {\n",
     "  /**\n"
     "   * BUG-141: true when a guarded pop-up's navigation or redirect to `url` meets a `$popup` rule. The\n"
     "   * caller cancels it before any request; the pop-up then closes and the opener tab comes back.\n"
     "   */\n"
     "  private blockPopupNavigation(tab: Tab, url: string): boolean {\n"
     "    const guard = tab.popupGuard;\n"
     "    if (guard === undefined || !isWebUrl(url)) return false;\n"
     "    if (guard.approved === url) { guard.approved = undefined; return false; }\n"
     "    if (!tab.profile.pipeline.decidePopup(guard.openerId, guard.openerUrl, url)) return false;\n"
     "    tab.popupGuard = undefined;\n"
     "    this.recordPopup({ openerId: guard.openerId, url, disposition: 'navigation', allowed: false, reason: 'shield', time: Date.now() });\n"
     "    // Leave Chromium's navigation callback before closing.\n"
     "    setImmediate(() => {\n"
     "      if (tab.contents.isDestroyed()) return;\n"
     "      if (this.activeId === tab.id && this.tabs.has(guard.openerId)) this.activate(guard.openerId, false);\n"
     "      tab.contents.close();\n"
     "    });\n"
     "    return true;\n"
     "  }\n"
     "\n"
     "  private recordPopup(decision: PopupDecision): void {\n"),

    # The per-tab counter now includes refused pop-ups (counted on the opener).
    ('src/shared/browser.ts',
     "  /** Network requests blocked by a rule since this tab last started loading a page. */\n",
     "  /** Network requests and pop-ups (BUG-141, counted on the opener) blocked by a rule since this tab last started loading a page. */\n"),

    # Callers of the worker result: each set is now { main, popups }.
    ('test/unit/filter-updates.test.ts',
     "  const [bytes] = await parseOffThread([[text]]);\n"
     "  assert.ok(bytes);\n"
     "  assert.deepEqual(Buffer.from(bytes), Buffer.from(ElectronBlocker.parse(text, ENGINE_OPTIONS).serialize()));\n",
     "  const [parsed] = await parseOffThread([[text]]);\n"
     "  assert.ok(parsed);\n"
     "  assert.deepEqual(Buffer.from(parsed.main), Buffer.from(ElectronBlocker.parse(text, ENGINE_OPTIONS).serialize()));\n"),
    ('test/packaged/native.ts',
     "  assert.equal(parsed.length, 1); assert.ok(parsed[0]!.length > 0);\n",
     "  assert.equal(parsed.length, 1); assert.ok(parsed[0]!.main.length > 0 && parsed[0]!.popups.length > 0);\n"),

    # Scripts: the native pop-up suite, inside npm test.
    (PACKAGE,
     '    "test:blob-popups": "electron out/test/blob-popups/run.js",\n',
     '    "test:blob-popups": "electron out/test/blob-popups/run.js",\n'
     '    "test:popups": "electron out/test/popups/run.js",\n'),
    (PACKAGE,
     "npm run test:blob-popups && npm run test:text-editing",
     "npm run test:blob-popups && npm run test:popups && npm run test:text-editing"),
])
