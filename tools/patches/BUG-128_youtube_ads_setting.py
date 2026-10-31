r"""BUG-128 fix: YouTube video-ad removal becomes its own Shield setting, off by default.

Owner checks 2026-10-31 on the signed-in profile: installed 0.1.8 with EasyList on
(pruning on) is refused by YouTube; a source run with EasyList on and pruning off
(`--bug128-pruning=off`) plays, with video ads. A signed-out canary pilot with
pruning on played 5/5 without ads. So our player pruning, not EasyList's rules,
triggers the refusal for the signed-in account. Owner decision: split pruning
from EasyList into "Remove YouTube video ads (experimental)", default off.

- youtube-policy.ts: the gate is the setting (plus player origin, no site
  exception, Shield not explicitly unprotected); EasyList no longer decides it.
- pipeline.ts: per-profile `removeYouTubeVideoAds`, live changes notify the mode
  observers (open YouTube pages switch future player data; nothing reloads).
  Private windows copy the choice when they open, like the list set.
- preferences.ts: schema 7 `removeYouTubeVideoAds`; older files read it as off.
- Command `youtube-video-ads` (validated), state `youtubeAds`, Shield panel
  checkbox with an honest status line.
"""
from patchlib import apply

POLICY = 'src/main/shield/youtube-policy.ts'
PIPELINE = 'src/main/shield/pipeline.ts'
COSMETICS = 'src/main/shield/cosmetics.ts'
PREFS = 'src/main/preferences.ts'
SHARED = 'src/shared/browser.ts'
SHELL = 'src/main/browser-shell.ts'
HTML = 'src/ui/index.html'
UI = 'src/ui/browser.ts'

hunks = [
    # Gate
    (POLICY,
     "/**\n"
     " * Player pruning runs only for a player origin, while EasyList is active and the site has no\n"
     " * \"Off for this site\" exception. `override` is test-only (BUG-128 diagnostics); production passes none.\n"
     " */\n"
     "export function playerPruningEnabled(input: { readonly playerOrigin: boolean; readonly lists: readonly string[]; readonly excepted: boolean; readonly override?: boolean }): boolean {\n"
     "  return input.playerOrigin && !input.excepted && (input.override ?? input.lists.includes('EasyList'));\n"
     "}\n",
     "/**\n"
     " * Player pruning runs only for a player origin, when the owner turned on \"Remove YouTube video ads\",\n"
     " * the site has no \"Off for this site\" exception and Shield is not explicitly unprotected. It is no\n"
     " * longer tied to EasyList (BUG-128: YouTube refused playback for a signed-in account while pruning).\n"
     " * `override` is test-only (BUG-128 diagnostics); production passes none.\n"
     " */\n"
     "export function playerPruningEnabled(input: { readonly playerOrigin: boolean; readonly enabled: boolean; readonly excepted: boolean;\n"
     "  readonly unprotected: boolean; readonly override?: boolean }): boolean {\n"
     "  return input.playerOrigin && !input.excepted && !input.unprotected && (input.override ?? input.enabled);\n"
     "}\n"),
    (COSMETICS,
     " * `playerPruningOverride` is for BUG-128 diagnostics only (test harness variants); the production\n"
     " * entry never passes it, so pruning follows EasyList and the site exception.\n",
     " * `playerPruningOverride` is for BUG-128 diagnostics only (test harness variants, developer source\n"
     " * runs); otherwise pruning follows the profile's \"Remove YouTube video ads\" choice and site exception.\n"),
    (COSMETICS,
     "    return pipeline !== undefined && playerPruningEnabled({ playerOrigin: isPlayerOrigin(url, fixturePlayerOrigins),\n"
     "      lists: pipeline.shieldEngine.lists, excepted: pipeline.exceptions.has(siteOf(url)),\n",
     "    return pipeline !== undefined && playerPruningEnabled({ playerOrigin: isPlayerOrigin(url, fixturePlayerOrigins),\n"
     "      enabled: pipeline.removeYouTubeVideoAds, unprotected: pipeline.protectionStatus?.state === 'unprotected',\n"
     "      excepted: pipeline.exceptions.has(siteOf(url)),\n"),
    # Pipeline
    (PIPELINE,
     "  private currentStatus: ShieldStatus | undefined;\n"
     "  /** User-approved \"Off for this site\" exceptions for this session's profile. */\n",
     "  private currentStatus: ShieldStatus | undefined;\n"
     "  private youtubeVideoAds = false;\n"
     "  /** User-approved \"Off for this site\" exceptions for this session's profile. */\n"),
    (PIPELINE,
     "  /** Seed independent Balanced/Strict choices from the current validated list set.\n"
     "   * Never copy mode, exceptions, counters, observers or personal preferences.\n"
     "   */\n"
     "  copyProtectionTo(target: PolicyPipeline): void {\n"
     "    if (this.catalog === undefined) return; // Fixture-only profiles have no catalog.\n",
     "  /** Seed independent Balanced/Strict choices from the current validated list set.\n"
     "   * Never copy mode, exceptions, counters, observers or personal preferences. The\n"
     "   * \"Remove YouTube video ads\" choice is copied at open, like the list set (BUG-128).\n"
     "   */\n"
     "  copyProtectionTo(target: PolicyPipeline): void {\n"
     "    target.youtubeVideoAds = this.youtubeVideoAds;\n"
     "    if (this.catalog === undefined) return; // Fixture-only profiles have no catalog.\n"),
    (PIPELINE,
     "  get protectionStatus(): ShieldStatus | undefined { return this.currentStatus; }\n",
     "  get protectionStatus(): ShieldStatus | undefined { return this.currentStatus; }\n"
     "\n"
     "  /** \"Remove YouTube video ads\" (BUG-128): separate from EasyList, off unless the owner turns it on. */\n"
     "  get removeYouTubeVideoAds(): boolean { return this.youtubeVideoAds; }\n"
     "\n"
     "  /** Open YouTube pages switch future player data through the mode observers; nothing reloads. */\n"
     "  setRemoveYouTubeVideoAds(enabled: boolean): void {\n"
     "    if (this.youtubeVideoAds === enabled) return;\n"
     "    this.youtubeVideoAds = enabled;\n"
     "    for (const observer of this.modeObservers) { try { observer(); } catch { /* UI cannot affect protection. */ } }\n"
     "  }\n"),
    # Preferences schema 7
    (PREFS,
     " * - Schema 6 adds the default download folder; older files keep the Windows default.\n",
     " * - Schema 7 adds \"Remove YouTube video ads\" (`removeYouTubeVideoAds`, BUG-128). Older files\n"
     " *   read it as off: it used to follow EasyList, and YouTube refused playback for a signed-in account.\n"
     " * - Schema 6 adds the default download folder; older files keep the Windows default.\n"),
    (PREFS,
     "export const PREFERENCES_SCHEMA = 6;\n",
     "export const PREFERENCES_SCHEMA = 7;\n"),
    (PREFS,
     "const KEYS = [...KEYS_V5, 'downloadFolder'];\n",
     "const KEYS_V6 = [...KEYS_V5, 'downloadFolder'];\n"
     "const KEYS = [...KEYS_V6, 'removeYouTubeVideoAds'];\n"),
    (PREFS,
     "  readonly downloadFolder: string | null;\n"
     "}\n",
     "  readonly downloadFolder: string | null;\n"
     "  /** Opt-in YouTube player-data ad removal (schema 7, BUG-128); off by default. */\n"
     "  readonly removeYouTubeVideoAds: boolean;\n"
     "}\n"),
    (PREFS,
     "export const DEFAULT_PREFERENCES: Preferences = freeze('duckduckgo', 'balanced', [], false, false, [], false, null);\n",
     "export const DEFAULT_PREFERENCES: Preferences = freeze('duckduckgo', 'balanced', [], false, false, [], false, null, false);\n"),
    (PREFS,
     "function freeze(searchProvider: SearchProvider, shieldMode: ShieldMode, siteExceptions: readonly string[], askDownloadDestination: boolean, autoUpdateLists: boolean, disabledLists: readonly string[], blockThirdPartyCookies: boolean, downloadFolder: string | null): Preferences {\n"
     "  return Object.freeze({ searchProvider, shieldMode, siteExceptions: Object.freeze([...siteExceptions]), askDownloadDestination, autoUpdateLists, disabledLists: Object.freeze([...disabledLists]), blockThirdPartyCookies, downloadFolder });\n",
     "function freeze(searchProvider: SearchProvider, shieldMode: ShieldMode, siteExceptions: readonly string[], askDownloadDestination: boolean, autoUpdateLists: boolean, disabledLists: readonly string[], blockThirdPartyCookies: boolean, downloadFolder: string | null, removeYouTubeVideoAds: boolean): Preferences {\n"
     "  return Object.freeze({ searchProvider, shieldMode, siteExceptions: Object.freeze([...siteExceptions]), askDownloadDestination, autoUpdateLists, disabledLists: Object.freeze([...disabledLists]), blockThirdPartyCookies, downloadFolder, removeYouTubeVideoAds });\n"),
    (PREFS,
     "record['schema'] === 5 ? KEYS_V5 : KEYS).includes(key)).length;\n",
     "record['schema'] === 5 ? KEYS_V5 : record['schema'] === 6 ? KEYS_V6 : KEYS).includes(key)).length;\n"),
    (PREFS,
     "  if (folder !== null && !isDownloadFolderPath(folder)) problems.push('default download folder reset to Windows Downloads/VOID HORIZON');\n"
     "  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true, auto === true, [...lists].sort(), cookies === true, isDownloadFolderPath(folder) ? folder : null), problems };\n",
     "  if (folder !== null && !isDownloadFolderPath(folder)) problems.push('default download folder reset to Windows Downloads/VOID HORIZON');\n"
     "  const youtube = (record['schema'] as number) < 7 ? false : record['removeYouTubeVideoAds'];\n"
     "  if (typeof youtube !== 'boolean') problems.push('YouTube video ad removal reset to off');\n"
     "  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true, auto === true, [...lists].sort(), cookies === true, isDownloadFolderPath(folder) ? folder : null, youtube === true), problems };\n"),
    (PREFS,
     "    if (typeof next.blockThirdPartyCookies !== 'boolean') throw new Error('Invalid third-party cookie choice');\n",
     "    if (typeof next.blockThirdPartyCookies !== 'boolean') throw new Error('Invalid third-party cookie choice');\n"
     "    if (typeof next.removeYouTubeVideoAds !== 'boolean') throw new Error('Invalid YouTube video ad choice');\n"),
    (PREFS,
     "next.blockThirdPartyCookies, next.downloadFolder);\n"
     "    return this.persist();\n",
     "next.blockThirdPartyCookies, next.downloadFolder, next.removeYouTubeVideoAds);\n"
     "    return this.persist();\n"),
    (PREFS,
     "blockThirdPartyCookies: this.current.blockThirdPartyCookies, downloadFolder: this.current.downloadFolder },\n",
     "blockThirdPartyCookies: this.current.blockThirdPartyCookies, downloadFolder: this.current.downloadFolder, removeYouTubeVideoAds: this.current.removeYouTubeVideoAds },\n"),
    (PREFS,
     "    setMode(mode: ShieldMode): void;\n"
     "  };\n"
     "}\n",
     "    setMode(mode: ShieldMode): void;\n"
     "    setRemoveYouTubeVideoAds(enabled: boolean): void;\n"
     "  };\n"
     "}\n"),
    (PREFS,
     "  const { shieldMode, siteExceptions } = store.values;\n",
     "  const { shieldMode, siteExceptions } = store.values;\n"
     "  // Saved even while Shield is unprotected; the gate itself refuses pruning then.\n"
     "  profile.pipeline.setRemoveYouTubeVideoAds(store.values.removeYouTubeVideoAds);\n"),
    # Shared command/state
    (SHARED,
     "  | { action: 'download-ask' | 'shield-auto-update' | 'block-third-party-cookies'; enabled: boolean }\n",
     "  | { action: 'download-ask' | 'shield-auto-update' | 'block-third-party-cookies' | 'youtube-video-ads'; enabled: boolean }\n"),
    (SHARED,
     "  cookies: { available: boolean; saved: boolean; active: boolean };\n",
     "  cookies: { available: boolean; saved: boolean; active: boolean };\n"
     "  /** \"Remove YouTube video ads\" (BUG-128): changeable in normal windows; private windows show their copy. */\n"
     "  youtubeAds: { available: boolean; enabled: boolean };\n"),
    (SHARED,
     "    case 'download-ask': case 'shield-auto-update': case 'block-third-party-cookies':\n",
     "    case 'download-ask': case 'shield-auto-update': case 'block-third-party-cookies': case 'youtube-video-ads':\n"),
    # Shell
    (SHELL,
     "      cookies: { available: this.profile.kind === 'normal' && this.preferences !== undefined, saved: this.preferences?.values.blockThirdPartyCookies ?? false, active: thirdPartyCookiesBlocked() },\n",
     "      cookies: { available: this.profile.kind === 'normal' && this.preferences !== undefined, saved: this.preferences?.values.blockThirdPartyCookies ?? false, active: thirdPartyCookiesBlocked() },\n"
     "      youtubeAds: { available: this.profile.kind === 'normal' && this.preferences !== undefined, enabled: this.profile.pipeline.removeYouTubeVideoAds },\n"),
    (SHELL,
     "        this.preferences.update({ blockThirdPartyCookies: command.enabled }); break;\n",
     "        this.preferences.update({ blockThirdPartyCookies: command.enabled }); break;\n"
     "      case 'youtube-video-ads':\n"
     "        if (!this.preferences || this.profile.kind !== 'normal' || this.openPanel() !== 'shield') throw new Error('YouTube video ad choices are not available');\n"
     "        // BUG-128: open YouTube pages switch future player data; nothing reloads (Audio is King).\n"
     "        this.profile.pipeline.setRemoveYouTubeVideoAds(command.enabled);\n"
     "        this.preferences.update({ removeYouTubeVideoAds: command.enabled }); break;\n"),
    # UI
    (HTML,
     "    <p id=\"cookie-status\" class=\"muted\" role=\"status\"></p>\n",
     "    <p id=\"cookie-status\" class=\"muted\" role=\"status\"></p>\n"
     "    <label id=\"youtube-ads-row\" class=\"case-option\"><input id=\"youtube-ads\" type=\"checkbox\" aria-describedby=\"youtube-ads-status\"> Remove YouTube video ads (experimental)</label>\n"
     "    <p id=\"youtube-ads-status\" class=\"muted\" role=\"status\"></p>\n"),
    (UI,
     "function renderCookies(cookies: BrowserState['cookies']): void {\n",
     "function renderYouTubeAds(youtube: BrowserState['youtubeAds']): void {\n"
     "  const box = element<HTMLInputElement>('youtube-ads');\n"
     "  box.checked = youtube.enabled;\n"
     "  box.disabled = !youtube.available;\n"
     "  const caution = 'While you are signed in to YouTube, YouTube may refuse playback with an ad-blocker warning when this is on.';\n"
     "  element('youtube-ads-status').textContent = !youtube.available\n"
     "    ? `${youtube.enabled ? 'On' : 'Off'} in this private window, as chosen in the normal window when it opened.`\n"
     "    : youtube.enabled ? `On. Removes ad entries from YouTube's player data for videos loaded from now on; open pages are not reloaded. ${caution} Turn it off if that happens.`\n"
     "    : 'Off. YouTube video ads may play. Your filter lists still block the ad requests and hide the sponsored slots they cover.';\n"
     "}\n"
     "\n"
     "function renderCookies(cookies: BrowserState['cookies']): void {\n"),
    (UI,
     "  renderCookies(state.cookies);\n",
     "  renderCookies(state.cookies);\n"
     "  renderYouTubeAds(state.youtubeAds);\n"),
    (UI,
     "element('cookie-block').addEventListener('change', (event) => {\n",
     "element('youtube-ads').addEventListener('change', (event) => {\n"
     "  void command({ action: 'youtube-video-ads', enabled: (event.target as HTMLInputElement).checked });\n"
     "});\n"
     "element('cookie-block').addEventListener('change', (event) => {\n"),
]

apply('BUG-128 YouTube video ads setting', hunks)
