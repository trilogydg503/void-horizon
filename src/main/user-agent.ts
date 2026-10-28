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
 */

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
