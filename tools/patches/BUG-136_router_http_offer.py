"""BUG-136: an HTTP-only router (home router at 192.168.88.1) stays blank.

A typed bare address opens as HTTPS. The router refuses port 443, the load fails,
and the tab showed only a generic error. For a local-network host whose HTTPS load
fails in a way HTTP can fix, offer an explicit "Open over HTTP" button. The http:
address is computed in the main process from the tab's own failed load; the UI sends
only the tab id. Public sites never get the offer, and nothing falls back on its own.
New helper: src/main/local-http.ts (written as a new file).
"""
from patchlib import apply

NAV_ERROR_OLD = '''  private navigationError(id: number, error: unknown): void {
    if (this.window.isDestroyed() || !this.tabs.has(id) || (error as { code?: string }).code === 'ERR_ABORTED') return;
    this.messages.set(id, 'Page could not load. Check the address or connection; HTTPS errors require explicit action.');
    this.publish();
  }'''

NAV_ERROR_NEW = '''  private navigationError(id: number, error: unknown, url?: string): void {
    const code = (error as { code?: string }).code ?? '';
    if (this.window.isDestroyed() || !this.tabs.has(id) || code === 'ERR_ABORTED') return;
    // BUG-136: an HTTP-only router or other local device. Offer HTTP; never switch on our own.
    const failed = url ?? (error as { url?: unknown }).url;
    const offer = typeof failed === 'string' ? httpFallbackFor(failed, code) : undefined;
    if (offer) {
      this.httpOffers.set(id, offer);
      this.messages.set(id, `${new URL(offer).host} did not answer over HTTPS (${code}). Routers and other local devices often use HTTP only.`);
    } else {
      this.httpOffers.delete(id);
      this.messages.set(id, 'Page could not load. Check the address or connection; HTTPS errors require explicit action.');
    }
    this.publish();
  }

  /** BUG-136: an HTTP offer belongs to the load that failed; any later page load in the tab withdraws it. */
  private forgetHttpOffer(contents: WebContents): void {
    const start = (details: { isMainFrame: boolean; isSameDocument: boolean }): void => {
      if (details.isMainFrame && !details.isSameDocument && this.httpOffers.delete(contents.id)) this.messages.delete(contents.id);
    };
    contents.on('did-start-navigation', start);
    contents.once('destroyed', () => contents.off('did-start-navigation', start));
  }'''

FALLBACK_CASE = '''      case 'http-fallback': {
        // BUG-136: the address comes from this tab's own failed HTTPS load, never from the UI.
        if (!tab || tab.id !== command.id || !this.tabs.has(command.id)) throw new Error('HTTP offer requires the active owned tab');
        const offer = this.httpOffers.get(tab.id);
        if (offer === undefined) throw new Error('This tab has no HTTP offer');
        this.httpOffers.delete(tab.id); this.messages.delete(tab.id);
        void this.tabs.navigate(tab, offer).catch((error: unknown) => {
          if (tab.contents.isDestroyed() || !this.tabs.all.includes(tab) || (error as { code?: string }).code === 'ERR_ABORTED') return;
          this.navigationError(tab.id, error, offer);
        });
        tab.contents.focus();
        break;
      }
      case 'back': if (tab?.contents.navigationHistory.canGoBack())'''

apply('BUG-136_router_http_offer', [
    # Shared command/state contract.
    ('src/shared/browser.ts',
     "'viewer-images' | 'page-print'; id: number }",
     "'viewer-images' | 'page-print' | 'http-fallback'; id: number }"),
    ('src/shared/browser.ts',
     "case 'viewer-images': case 'page-print':\n      if (keys === 'action,id'",
     "case 'viewer-images': case 'page-print': case 'http-fallback':\n      if (keys === 'action,id'"),
    ('src/shared/browser.ts',
     '  tabs: TabState[]; activeId: number | null; message: string; provider: SearchProvider; shield: ShieldStatus;\n',
     '  tabs: TabState[]; activeId: number | null; message: string; provider: SearchProvider; shield: ShieldStatus;\n'
     '  /** BUG-136: the active tab\'s http: address after a local device failed over HTTPS; null otherwise. */\n'
     '  httpFallback: string | null;\n'),
    # The failed address travels with native load failures.
    ('src/main/tabs.ts',
     "contents.on('did-fail-load', (_event, code, description, _url, isMainFrame) => {\n"
     "      if (isMainFrame && code !== -3 && this.tabs.get(tab.id) === tab) {\n"
     "        this.options.onNavigationError?.(tab, Object.assign(new Error(description), { code: description }));",
     "contents.on('did-fail-load', (_event, code, description, url, isMainFrame) => {\n"
     "      if (isMainFrame && code !== -3 && this.tabs.get(tab.id) === tab) {\n"
     "        this.options.onNavigationError?.(tab, Object.assign(new Error(description), { code: description, url }));"),
    # Shell: offer state, command, cleanup.
    ('src/main/browser-shell.ts',
     "import { resolveAddress } from './address';\n",
     "import { resolveAddress } from './address';\nimport { httpFallbackFor } from './local-http';\n"),
    ('src/main/browser-shell.ts',
     '  private readonly messages = new Map<number, string>();\n',
     '  private readonly messages = new Map<number, string>();\n'
     '  /** BUG-136: per tab, the http: address the owner may open after a local device failed over HTTPS. */\n'
     '  private readonly httpOffers = new Map<number, string>();\n'),
    ('src/main/browser-shell.ts',
     'onContents: (contents) => { this.editing.attach(contents); this.explainCrashes(contents); },',
     'onContents: (contents) => { this.editing.attach(contents); this.explainCrashes(contents); this.forgetHttpOffer(contents); },'),
    ('src/main/browser-shell.ts',
     '      message: [this.messages.get(this.tabs.active?.id ?? 0) ?? DEFAULT_MESSAGE,',
     '      httpFallback: this.httpOffers.get(this.tabs.active?.id ?? 0) ?? null,\n'
     '      message: [this.messages.get(this.tabs.active?.id ?? 0) ?? DEFAULT_MESSAGE,'),
    ('src/main/browser-shell.ts',
     "command.action === 'reload')) this.messages.delete(tab.id);\n",
     "command.action === 'reload')) { this.messages.delete(tab.id); this.httpOffers.delete(tab.id); }\n"),
    ('src/main/browser-shell.ts',
     "      case 'navigate':\n        if (!tab) break;\n        try {\n",
     "      case 'navigate':\n        if (!tab) break;\n        this.httpOffers.delete(tab.id);\n        try {\n"),
    ('src/main/browser-shell.ts',
     "            this.navigationError(tab.id, error);\n          });\n          if (url !== 'about:blank') tab.contents.focus();",
     "            this.navigationError(tab.id, error, url);\n          });\n          if (url !== 'about:blank') tab.contents.focus();"),
    ('src/main/browser-shell.ts',
     "      case 'back': if (tab?.contents.navigationHistory.canGoBack())",
     FALLBACK_CASE),
    ('src/main/browser-shell.ts',
     '    for (const id of this.messages.keys()) if (!this.tabs.all.some((tab) => tab.id === id)) this.messages.delete(id);\n',
     '    for (const id of this.messages.keys()) if (!this.tabs.all.some((tab) => tab.id === id)) this.messages.delete(id);\n'
     '    for (const id of this.httpOffers.keys()) if (!this.tabs.has(id)) this.httpOffers.delete(id);\n'),
    ('src/main/browser-shell.ts', NAV_ERROR_OLD, NAV_ERROR_NEW),
    # Trusted UI: one button next to the status message.
    ('src/ui/index.html',
     '<span id="message" role="status">',
     '<button id="http-fallback" type="button" hidden>Open over HTTP</button><span id="message" role="status">'),
    ('src/ui/browser.ts',
     "  element('message').textContent = state.message;\n",
     "  element('message').textContent = state.message;\n"
     "  element('http-fallback').hidden = state.httpFallback === null;\n"
     "  element('http-fallback').title = state.httpFallback ? `Open ${state.httpFallback} over HTTP. It is not encrypted: others on your network could read what you send.` : '';\n"),
    ('src/ui/browser.ts',
     "'viewer-source', 'viewer-images', 'page-print'] as const) element(action).addEventListener('click', () => {",
     "'viewer-source', 'viewer-images', 'page-print', 'http-fallback'] as const) element(action).addEventListener('click', () => {"),
    ('src/ui/browser.css',
     '@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}',
     '@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}'
     '.status #http-fallback{font-size:11px;padding:3px 8px;white-space:nowrap;color:#e6bd78;background:#2a2212;border-color:#5a4a22}'),
    # A local host with a bad certificate still fails closed: no HTTP offer.
    ('test/https/run.ts',
     "    assert.equal(rogue.seen('rogue').length, 0); assert.match(shell.state().message, /Page could not load/);\n",
     "    assert.equal(rogue.seen('rogue').length, 0); assert.match(shell.state().message, /Page could not load/);\n"
     "    assert.equal(shell.state().httpFallback, null, 'BUG-136: a certificate error never offers HTTP');\n"),
    # Regression suite, part of the full `npm test` routine right after the HTTPS suite.
    ('package.json',
     '    "test:https": "node scripts/retry-on-network-change.mjs out/test/https/run.js",\n',
     '    "test:https": "node scripts/retry-on-network-change.mjs out/test/https/run.js",\n'
     '    "test:router-login": "electron out/test/router-login/run.js",\n'),
    ('package.json',
     'npm run test:https && npm run test:instance',
     'npm run test:https && npm run test:router-login && npm run test:instance'),
])
