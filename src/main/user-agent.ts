/**
 * The user agent websites see (BUG-120).
 *
 * Electron's default adds the app token and `Electron/<version>` to Chromium's string, for example
 * `... (KHTML, like Gecko) VOIDHORIZON/0.1.4 Chrome/156.0.8078.48 Electron/45.0.0 Safari/537.36`.
 * Chrome and Brave send neither token. Sites that score browsers by user agent can treat the
 * Electron form as an embedded or automated client. VOID HORIZON sends the plain Chromium form,
 * with Chrome's reduced version (`Chrome/<major>.0.0.0`).
 *
 * Limits:
 *
 * - Only the user agent string changes. Client hints (`Sec-CH-UA`, `navigator.userAgentData`)
 *   are Chromium's own and already name no Electron brand.
 * - This is compatibility, not fingerprint resistance, and is not advertised as privacy.
 * - Exception (BUG-129): Google's sign-in hosts see Electron's own user agent; see `GOOGLE_SIGN_IN_HOSTS`.
 */
import type { WebContents } from 'electron';

const CHROMIUM_UA = /^(Mozilla\/5\.0 \([^)]+\) AppleWebKit\/[\d.]+ \(KHTML, like Gecko\)) (?:\S+ )*?Chrome\/(\d+)(?:\.\d+)* (?:\S+ )*?(Safari\/[\d.]+)$/;

/**
 * The plain Chromium form of Electron's default user agent. An unrecognized shape is returned
 * unchanged rather than guessed at; `npm run test:shell` fails when that happens after a runtime upgrade.
 */
export function standardUserAgent(electronDefault: string): string {
  const match = CHROMIUM_UA.exec(electronDefault);
  return match ? `${match[1]} Chrome/${match[2]}.0.0.0 ${match[3]}` : electronDefault;
}

/** True when `userAgent` carries no app or Electron token and uses Chrome's reduced version. */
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
    if (!/^https?:\/\//i.test(event.url) || restarts >= SIGN_IN_RESTART_LIMIT) return;
    restarts += 1;
    event.preventDefault();
    const url = event.url;
    setImmediate(() => { if (!contents.isDestroyed()) contents.loadURL(url).catch(() => undefined); });
  });
  contents.on('did-navigate', () => { restarts = 0; });
}
