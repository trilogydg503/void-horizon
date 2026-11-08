"""BUG-129: Google refuses a fresh sign-in ("This browser or app may not be secure").

BUG-120 made every site see a plain Chrome-shaped user agent. Other Electron browsers
measured that Google's sign-in rejects exactly that shape on an Electron engine and
accepts Electron's own unmodified identity (stablyai/orca#11518: Chrome-shaped 12/12
rejected, extra product token 0/12; aurigax-ai/ostia#626: full real sign-in with the
Electron UA on the account hosts only). Client hints were measured as not the trigger.

Fix: while a tab's main-frame document is on accounts.google.com or accounts.youtube.com,
the tab presents Electron's own user agent, recorded before BUG-120's rewrite. The
main-frame request header (the policy pipeline's single onBeforeSendHeaders listener,
main frames only) and the page's navigator.userAgent (webContents.setUserAgent as a
main-frame navigation starts) switch together. A redirect crossing the boundary is
restarted as a new navigation (setUserAgent mid-load reloads the old page, and inside
did-redirect-navigation crashed Electron 45.2.2). Every other site, the session default
and service workers keep the plain form. Client hints stay Chromium's own.
"""
from patchlib import apply

UA_OLD = '''/** True when `userAgent` carries no app or Electron token and uses Chrome's reduced version. */
export function isStandardUserAgent(userAgent: string): boolean {
  return CHROMIUM_UA.test(userAgent) && standardUserAgent(userAgent) === userAgent;
}'''

UA_NEW = '''/** True when `userAgent` carries no app or Electron token and uses Chrome's reduced version. */
export function isStandardUserAgent(userAgent: string): boolean {
  return CHROMIUM_UA.test(userAgent) && standardUserAgent(userAgent) === userAgent;
}

/**
 * BUG-129: Google's account hosts. Their sign-in refuses ("This browser or app may not be secure",
 * `/v3/signin/rejected`) a Chrome-shaped user agent on an Electron engine and accepts Electron's own
 * identity, as measured by other Electron browsers (stablyai/orca#11518, aurigax-ai/ostia#626). Exact
 * hosts only: no other Google or YouTube site, no subdomain.
 */
export const GOOGLE_SIGN_IN_HOSTS: readonly string[] = Object.freeze(['accounts.google.com', 'accounts.youtube.com']);

let signInHosts: ReadonlySet<string> = new Set(GOOGLE_SIGN_IN_HOSTS);
let runtimeAgent: string | undefined;

/** Record Electron's own user agent before `standardUserAgent` replaces it (hardening.ts). First call wins. */
export function rememberRuntimeUserAgent(electronDefault: string): void {
  runtimeAgent ??= electronDefault;
}

/** Electron's unmodified user agent (app token, full Chrome version, `Electron/`), once recorded. */
export function runtimeUserAgent(): string | undefined {
  return runtimeAgent;
}

/** Test-only: loopback suites stand in a fixture host for the Google hosts. Production never calls this. */
export function useSignInHostsForTests(hosts: readonly string[]): void {
  signInHosts = new Set(hosts);
}

/** True for an http(s) document on a sign-in host, matched by exact host name. */
export function isSignInDocument(url: string, hosts: ReadonlySet<string> = signInHosts): boolean {
  let parsed: URL;
  try { parsed = new URL(url); } catch { return false; }
  return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && hosts.has(parsed.hostname);
}

/** The user agent a main-frame document at `url` presents: the runtime one on a sign-in host, else `standard`. */
export function identityFor(url: string, standard: string, runtime: string | undefined): string {
  return runtime !== undefined && isSignInDocument(url) ? runtime : standard;
}

/** Boundary-crossing redirects restarted per tab before a page commits; past this a loop proceeds unswitched. */
export const SIGN_IN_RESTART_LIMIT = 5;

/**
 * Keep a tab's `navigator.userAgent` on its main-frame document's identity. The request header for
 * that document is set by the policy pipeline (main frames only). Subresources follow the tab, so
 * the whole sign-in page presents one browser; workers started by it inherit it too.
 *
 * Chromium takes a new override cleanly only as a navigation starts. Changing it while a load is in
 * flight makes WebContents reload the last committed page: inside `did-redirect-navigation` that
 * crashed Electron 45.2.2, and at `will-redirect` it replaced the redirect with that reload. So a
 * main-frame redirect that crosses the sign-in boundary is stopped and started again as a new
 * navigation to the same http(s) address, which then switches at its start. A restarted request is
 * a GET without the original Referer (a 307/308 POST into the account hosts would become a GET).
 */
export function attachSignInIdentity(contents: WebContents): void {
  let restarts = 0;
  const wanted = (url: string): string => identityFor(url, contents.session.getUserAgent(), runtimeAgent);
  contents.on('did-start-navigation', (details: { url: string; isMainFrame: boolean; isSameDocument: boolean }) => {
    if (!details.isMainFrame || details.isSameDocument || contents.isDestroyed()) return;
    const agent = wanted(details.url);
    if (contents.getUserAgent() !== agent) contents.setUserAgent(agent);
  });
  contents.on('will-redirect', (event) => {
    if (!event.isMainFrame || event.isSameDocument || contents.getUserAgent() === wanted(event.url)) return;
    if (!/^https?:\\/\\//i.test(event.url) || restarts >= SIGN_IN_RESTART_LIMIT) return;
    restarts += 1;
    event.preventDefault();
    const url = event.url;
    setImmediate(() => { if (!contents.isDestroyed()) contents.loadURL(url).catch(() => undefined); });
  });
  contents.on('did-navigate', () => { restarts = 0; });
}'''

UA_DOC_OLD = ''' * - Only the user agent string changes. Client hints (`Sec-CH-UA`, `navigator.userAgentData`)
 *   are Chromium's own and already name no Electron brand.
 * - This is compatibility, not fingerprint resistance, and is not advertised as privacy.
 */
'''

UA_DOC_NEW = ''' * - Only the user agent string changes. Client hints (`Sec-CH-UA`, `navigator.userAgentData`)
 *   are Chromium's own and already name no Electron brand.
 * - This is compatibility, not fingerprint resistance, and is not advertised as privacy.
 * - Exception (BUG-129): Google's sign-in hosts see Electron's own user agent; see `GOOGLE_SIGN_IN_HOSTS`.
 */
import type { WebContents } from 'electron';
'''

HARDEN_OLD = "  app.userAgentFallback = standardUserAgent(app.userAgentFallback);\n"
HARDEN_NEW = ("  // BUG-129: keep Electron's own identity for Google's sign-in hosts before replacing it.\n"
              "  rememberRuntimeUserAgent(app.userAgentFallback);\n"
              "  app.userAgentFallback = standardUserAgent(app.userAgentFallback);\n")

PIPE_INSTALL_OLD = '''    session.webRequest.onHeadersReceived({ urls: ['<all_urls>'] }, (details, callback) => {'''
PIPE_INSTALL_NEW = '''    // BUG-129: a main-frame request carries the identity its document will have (user-agent.ts).
    session.webRequest.onBeforeSendHeaders({ urls: ['<all_urls>'], types: ['mainFrame'] }, (details, callback) => {
      callback(pipeline.mainFrameHeaders(details));
    });
    session.webRequest.onHeadersReceived({ urls: ['<all_urls>'] }, (details, callback) => {'''

PIPE_UNINSTALL_OLD = '''    this.session.webRequest.onBeforeRequest(null);
    this.session.webRequest.onHeadersReceived(null);'''
PIPE_UNINSTALL_NEW = '''    this.session.webRequest.onBeforeRequest(null);
    this.session.webRequest.onBeforeSendHeaders(null);
    this.session.webRequest.onHeadersReceived(null);'''

PIPE_METHOD_OLD = '''  private onBeforeRequest(details: Electron.OnBeforeRequestListenerDetails): Electron.CallbackResponse {'''
PIPE_METHOD_NEW = '''  /**
   * BUG-129: Google's sign-in hosts get Electron's own user agent, every other document the session's plain
   * one. Main frames only (the listener filter); the tab's page identity follows in user-agent.ts. A failure
   * leaves the request unchanged rather than holding it.
   */
  mainFrameHeaders(details: Electron.OnBeforeSendHeadersListenerDetails): Electron.BeforeSendResponse {
    try {
      const runtime = runtimeUserAgent();
      if (runtime === undefined) return {};
      const requestHeaders: Record<string, string> = {};
      for (const [name, value] of Object.entries(details.requestHeaders)) if (name.toLowerCase() !== 'user-agent') requestHeaders[name] = value;
      requestHeaders['User-Agent'] = identityFor(details.url, this.session.getUserAgent(), runtime);
      return { requestHeaders };
    } catch {
      return {};
    }
  }

  private onBeforeRequest(details: Electron.OnBeforeRequestListenerDetails): Electron.CallbackResponse {'''

apply('BUG-129_google_sign_in_identity', [
    ('src/main/user-agent.ts', UA_DOC_OLD, UA_DOC_NEW),
    ('src/main/user-agent.ts', UA_OLD, UA_NEW),
    ('src/main/hardening.ts',
     "import { standardUserAgent } from './user-agent';",
     "import { rememberRuntimeUserAgent, standardUserAgent } from './user-agent';"),
    ('src/main/hardening.ts',
     " *   (BUG-120, user-agent.ts). Set before any session exists, so all of them inherit it.\n",
     " *   (BUG-120, user-agent.ts). Set before any session exists, so all of them inherit it.\n"
     " *   Google's sign-in hosts are the one exception (BUG-129): they see Electron's own user agent.\n"),
    ('src/main/hardening.ts', HARDEN_OLD, HARDEN_NEW),
    ('src/main/tabs.ts',
     "import { attachFrameCosmetics } from './shield/frame-cosmetics';\n",
     "import { attachFrameCosmetics } from './shield/frame-cosmetics';\n"
     "import { attachSignInIdentity } from './user-agent';\n"),
    ('src/main/tabs.ts',
     "    attachFrameCosmetics(contents);\n    profile.permissions.track(contents);\n",
     "    attachFrameCosmetics(contents);\n    attachSignInIdentity(contents); // BUG-129\n    profile.permissions.track(contents);\n"),
    ('src/main/shield/pipeline.ts',
     "import { pdfAsDownload } from '../viewer-format';\n",
     "import { pdfAsDownload } from '../viewer-format';\n"
     "import { identityFor, runtimeUserAgent } from '../user-agent';\n"),
    ('src/main/shield/pipeline.ts', PIPE_INSTALL_OLD, PIPE_INSTALL_NEW),
    ('src/main/shield/pipeline.ts', PIPE_UNINSTALL_OLD, PIPE_UNINSTALL_NEW),
    ('src/main/shield/pipeline.ts', PIPE_METHOD_OLD, PIPE_METHOD_NEW),
])
