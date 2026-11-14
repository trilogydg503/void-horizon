r"""Appearance: Dark / Light / Match Windows theme and "Force dark mode on light websites".

Source half (tests: appearance_theme_force_dark_tests.py). New module src/main/appearance.ts
is written separately (new file). This script wires it in:

- preferences schema 8: `theme` ('dark' default, 'light', 'system') and `forceDarkPages` (off);
  older files read as Dark/off without a rewrite; hostile values reset with a notice.
- shared: AppTheme + isAppTheme, commands `appearance-theme` and `force-dark-pages`
  (exact shapes), BrowserState.appearance.
- main.ts applies the saved theme and dark-page choice before any window.
- tabs.ts attaches force-dark to every adopted website tab (new tabs and popups).
- browser-shell.ts: state, About-panel-gated commands (normal window only), window
  backdrop that follows the theme.
- UI: Appearance section in About; light palette at the end of browser.css, gated on
  prefers-color-scheme: light and forced-colors: none.
"""
from patchlib import apply

PREFS = 'src/main/preferences.ts'
SHARED = 'src/shared/browser.ts'
MAIN = 'src/main/main.ts'
TABS = 'src/main/tabs.ts'
SHELL = 'src/main/browser-shell.ts'
HTML = 'src/ui/index.html'
UI = 'src/ui/browser.ts'
CSS = 'src/ui/browser.css'

LIGHT_CSS = """
/* Appearance section (About panel). */
#about-panel label[for="appearance-theme"]{display:block;margin:8px 0 4px}#appearance-theme{display:block;max-width:none;margin-bottom:4px}
/* Light theme (Appearance → Light, or Match Windows in Windows light app mode). Forced colours keep accessibility.css. */
@media (prefers-color-scheme: light) and (forced-colors: none) {
  :root { color-scheme: light; background: #f3f6f7; color: #10202a; }
  #fullscreen-strip { background: #ffffff; color: #10202a; }
  header { background: #ffffff; border-bottom-color: #d3dee1; }
  #private-indicator { color: #0a7f6c; border-color: #c3d2d6; }
  .brand, .eyebrow, #bookmark[aria-pressed=true] { color: #0a7f6c; }
  .tab { background: #e6eef0; }
  .tab[aria-selected=true] { background: #cfe9e3; }
  button, select { border-color: #c3d2d6; background: #eef3f4; color: #10202a; }
  button:hover { background: #d5ebe6; }
  .tab button, .tab button:hover, button.brand { background: none; }
  button.brand:hover { background: #eef3f4; }
  input { background: #ffffff; border-color: #b9cbd0; color: #10202a; }
  button:focus-visible, select:focus-visible, input:focus-visible { outline-color: #0a8f7a; }
  html [role="dialog"]:focus-visible, html summary:focus-visible { outline-color: #0a8f7a; }
  .status, .muted, .welcome p, .counts dt { color: #4f6670; }
  .status .shield { color: #0a6e5d; background: #e2f5f0; border-color: #9fd6c9; }
  .status .shield.site-off, .status #http-fallback { color: #7a5200; background: #fff4dc; border-color: #e3c27a; }
  .status .shield.off { color: #b3261e; background: #fde8e6; border-color: #efb3ae; }
  #shield-panel, #downloads-panel, #bookmarks-panel, #history-panel, #page-tools-panel, #share-panel, #about-panel {
    background: #ffffff; color: #10202a; border-color: #c3d2d6; box-shadow: 0 14px 40px rgba(16, 32, 42, .18);
  }
  #shield-panel h2, #downloads-panel h2, #bookmarks-panel h2, #history-panel h2, #page-tools-panel h2, #share-panel h2, #about-panel h2 { color: #0a7f6c; }
  .counts div { background: #eef3f4; }
  .notice { border-left-color: #c98a1a; }
  #download-list article, #bookmark-list article, #history-list article, #bookmark-import-sample article { border-top-color: #d3dee1; }
  #bookmark-import-preview { border-color: #c3d2d6; }
  #download-list progress, #about-progress, .case-option input { accent-color: #0a8f7a; }
  .electron-mark { color: #1b7f95; }
  html #inspector-content, html #inspector-entries li, html #site-permissions, html #filter-lists { border-top-color: #c3d2d6; }
  html #permission-grants li { border-top-color: #d3dee1; }
}
"""

APPEARANCE_HTML = (
    '    <h3 id="appearance-title">Appearance</h3>\n'
    '    <label for="appearance-theme">Theme</label>\n'
    '    <select id="appearance-theme" aria-describedby="appearance-note"><option value="dark">Dark</option><option value="light">Light</option><option value="system">Match Windows</option></select>\n'
    '    <p id="appearance-note" class="muted"></p>\n'
    '    <label id="force-dark-row" class="case-option"><input id="force-dark" type="checkbox" aria-describedby="force-dark-status"> Force dark mode on light websites</label>\n'
    '    <p id="force-dark-status" class="muted" role="status"></p>\n'
)

RENDER_APPEARANCE = (
    "/** Theme and dark pages apply live in every window; the normal window saves them. */\n"
    "function renderAppearance(appearance: BrowserState['appearance']): void {\n"
    "  const theme = element<HTMLSelectElement>('appearance-theme');\n"
    "  theme.value = appearance.theme;\n"
    "  theme.disabled = !appearance.available;\n"
    "  const box = element<HTMLInputElement>('force-dark');\n"
    "  box.checked = appearance.forceDarkPages;\n"
    "  box.disabled = !appearance.available;\n"
    "  element('appearance-note').textContent = (appearance.available ? '' : 'Chosen in the normal window; this window follows it. ')\n"
    "    + 'Sets VOID HORIZON\\'s colours and tells websites which design you prefer. Sites that offer both switch without reloading.'\n"
    "    + (appearance.theme === 'system' ? ' Match Windows follows Settings → Personalization → Colors → app mode.' : '');\n"
    "  element('force-dark-status').textContent = appearance.error\n"
    "    ? `Could not apply to every tab (${appearance.error}). A tab that still looks light changes at its next page.`\n"
    "    : appearance.forceDarkPages\n"
    "      ? 'On. Websites without a dark design are shown dark by Chromium\\'s automatic dark mode; sites with their own dark design keep it. Open tabs change without reloading. Some images and colours may look different; turn it off if a site is hard to read.'\n"
    "      : 'Off. Websites show their own colours.';\n"
    "}\n\n"
)

hunks = [
    # --- preferences: schema 8 ---
    (PREFS,
     " * - Schema 7 adds \"Remove YouTube video ads\"",
     " * - Schema 8 adds the browser theme (`theme`: dark, light or system; default dark) and \"Force dark\n"
     " *   mode on light websites\" (`forceDarkPages`, off). Older files read as Dark and off.\n"
     " * - Schema 7 adds \"Remove YouTube video ads\""),
    (PREFS,
     "import { isListName, type SearchProvider, type ShieldMode, type ShieldStatus } from '../shared/browser';",
     "import { isAppTheme, isListName, type AppTheme, type SearchProvider, type ShieldMode, type ShieldStatus } from '../shared/browser';"),
    (PREFS, "export const PREFERENCES_SCHEMA = 7;", "export const PREFERENCES_SCHEMA = 8;"),
    (PREFS,
     "const KEYS = [...KEYS_V6, 'removeYouTubeVideoAds'];",
     "const KEYS_V7 = [...KEYS_V6, 'removeYouTubeVideoAds'];\nconst KEYS = [...KEYS_V7, 'theme', 'forceDarkPages'];"),
    (PREFS,
     "  readonly removeYouTubeVideoAds: boolean;\n}",
     "  readonly removeYouTubeVideoAds: boolean;\n"
     "  /** Browser theme (schema 8): the UI and websites' prefers-color-scheme follow it. */\n"
     "  readonly theme: AppTheme;\n"
     "  /** Chromium's automatic dark mode for websites without a dark design (schema 8); off by default. */\n"
     "  readonly forceDarkPages: boolean;\n}"),
    (PREFS,
     "freeze('duckduckgo', 'balanced', [], false, false, [], false, null, false);",
     "freeze('duckduckgo', 'balanced', [], false, false, [], false, null, false, 'dark', false);"),
    (PREFS,
     "downloadFolder: string | null, removeYouTubeVideoAds: boolean): Preferences {",
     "downloadFolder: string | null, removeYouTubeVideoAds: boolean, theme: AppTheme, forceDarkPages: boolean): Preferences {"),
    (PREFS,
     "blockThirdPartyCookies, downloadFolder, removeYouTubeVideoAds });",
     "blockThirdPartyCookies, downloadFolder, removeYouTubeVideoAds, theme, forceDarkPages });"),
    (PREFS,
     "record['schema'] === 6 ? KEYS_V6 : KEYS)",
     "record['schema'] === 6 ? KEYS_V6 : record['schema'] === 7 ? KEYS_V7 : KEYS)"),
    (PREFS,
     "  if (typeof youtube !== 'boolean') problems.push('YouTube video ad removal reset to off');\n",
     "  if (typeof youtube !== 'boolean') problems.push('YouTube video ad removal reset to off');\n"
     "  const theme = (record['schema'] as number) < 8 ? 'dark' : record['theme'];\n"
     "  if (!isAppTheme(theme)) problems.push('theme reset to Dark');\n"
     "  const forceDark = (record['schema'] as number) < 8 ? false : record['forceDarkPages'];\n"
     "  if (typeof forceDark !== 'boolean') problems.push('force dark mode on light websites reset to off');\n"),
    (PREFS,
     "isDownloadFolderPath(folder) ? folder : null, youtube === true), problems };",
     "isDownloadFolderPath(folder) ? folder : null, youtube === true, isAppTheme(theme) ? theme : 'dark', forceDark === true), problems };"),
    (PREFS,
     "    if (typeof next.removeYouTubeVideoAds !== 'boolean') throw new Error('Invalid YouTube video ad choice');\n",
     "    if (typeof next.removeYouTubeVideoAds !== 'boolean') throw new Error('Invalid YouTube video ad choice');\n"
     "    if (!isAppTheme(next.theme)) throw new Error('Invalid theme');\n"
     "    if (typeof next.forceDarkPages !== 'boolean') throw new Error('Invalid force-dark choice');\n"),
    (PREFS,
     "next.downloadFolder, next.removeYouTubeVideoAds);",
     "next.downloadFolder, next.removeYouTubeVideoAds, next.theme, next.forceDarkPages);"),
    (PREFS,
     "removeYouTubeVideoAds: this.current.removeYouTubeVideoAds },",
     "removeYouTubeVideoAds: this.current.removeYouTubeVideoAds, theme: this.current.theme, forceDarkPages: this.current.forceDarkPages },"),
    # --- shared types and exact command shapes ---
    (SHARED,
     "export type SearchProvider = 'duckduckgo' | 'bing';\n",
     "export type SearchProvider = 'duckduckgo' | 'bing';\n"
     "/** Browser theme: the trusted UI and websites' prefers-color-scheme follow it. */\n"
     "export type AppTheme = 'dark' | 'light' | 'system';\n"
     "export function isAppTheme(value: unknown): value is AppTheme { return value === 'dark' || value === 'light' || value === 'system'; }\n"),
    (SHARED,
     "  | { action: 'download-ask' | 'shield-auto-update' | 'block-third-party-cookies' | 'youtube-video-ads'; enabled: boolean }\n",
     "  | { action: 'download-ask' | 'shield-auto-update' | 'block-third-party-cookies' | 'youtube-video-ads' | 'force-dark-pages'; enabled: boolean }\n"
     "  | { action: 'appearance-theme'; theme: AppTheme }\n"),
    (SHARED,
     "    case 'download-ask': case 'shield-auto-update': case 'block-third-party-cookies': case 'youtube-video-ads':\n",
     "    case 'download-ask': case 'shield-auto-update': case 'block-third-party-cookies': case 'youtube-video-ads': case 'force-dark-pages':\n"),
    (SHARED,
     "    case 'about-panel':\n",
     "    case 'appearance-theme':\n"
     "      if (keys === 'action,theme' && isAppTheme(record['theme'])) return { action: 'appearance-theme', theme: record['theme'] };\n"
     "      break;\n"
     "    case 'about-panel':\n"),
    (SHARED,
     "  youtubeAds: { available: boolean; enabled: boolean };\n",
     "  youtubeAds: { available: boolean; enabled: boolean };\n"
     "  /** Theme and \"Force dark mode on light websites\": changed in the normal window; every window follows. */\n"
     "  appearance: { available: boolean; theme: AppTheme; forceDarkPages: boolean; error: string };\n"),
    # --- main: apply before any window ---
    (MAIN,
     "import { applyThirdPartyCookiePolicy } from './cookie-policy';\n",
     "import { applyThirdPartyCookiePolicy } from './cookie-policy';\n"
     "import { setForceDarkPages, setTheme } from './appearance';\n"),
    (MAIN,
     "  const preferences = preferenceStore!;\n",
     "  const preferences = preferenceStore!;\n"
     "  // Before any window or dialog: the UI, websites' color-scheme and dark pages follow the saved appearance.\n"
     "  setTheme(preferences.values.theme);\n"
     "  setForceDarkPages(preferences.values.forceDarkPages);\n"),
    # --- tabs: every adopted website tab ---
    (TABS,
     "import { attachSignInIdentity } from './user-agent';\n",
     "import { attachSignInIdentity } from './user-agent';\n"
     "import { attachForceDark } from './appearance';\n"),
    (TABS,
     "    attachSignInIdentity(contents); // BUG-129\n",
     "    attachSignInIdentity(contents); // BUG-129\n"
     "    attachForceDark(contents); // Appearance: website tabs and popups, before their first navigation\n"),
    # --- shell: state, commands, backdrop ---
    (SHELL,
     "import { thirdPartyCookiesBlocked } from './cookie-policy';\n",
     "import { thirdPartyCookiesBlocked } from './cookie-policy';\n"
     "import { currentTheme, forceDarkError, forceDarkPagesEnabled, onColorsChange, setForceDarkPages, setTheme, windowBackground } from './appearance';\n"),
    (SHELL,
     "minHeight: 400, backgroundColor: '#080d12' });",
     "minHeight: 400, backgroundColor: windowBackground() });"),
    (SHELL,
     "    this.ui.setBackgroundColor('#00000000');\n",
     "    this.ui.setBackgroundColor('#00000000');\n"
     "    // The native backdrop shows while the UI repaints; it follows the theme too.\n"
     "    const stopColors = onColorsChange(() => { if (!this.window.isDestroyed()) this.window.setBackgroundColor(windowBackground()); });\n"
     "    this.window.once('closed', stopColors);\n"),
    (SHELL,
     "      youtubeAds: { available: this.profile.kind === 'normal' && this.preferences !== undefined, enabled: this.profile.pipeline.removeYouTubeVideoAds },\n",
     "      youtubeAds: { available: this.profile.kind === 'normal' && this.preferences !== undefined, enabled: this.profile.pipeline.removeYouTubeVideoAds },\n"
     "      appearance: { available: this.profile.kind === 'normal' && this.preferences !== undefined, theme: currentTheme(), forceDarkPages: forceDarkPagesEnabled(), error: forceDarkError() },\n"),
    (SHELL,
     "      case 'about-panel': this.setPanel(command.open, 'about'); break;\n",
     "      case 'about-panel': this.setPanel(command.open, 'about'); break;\n"
     "      case 'appearance-theme': case 'force-dark-pages':\n"
     "        if (!this.preferences || this.profile.kind !== 'normal' || this.openPanel() !== 'about') throw new Error('Appearance choices are not available');\n"
     "        // Live in every window; nothing reloads (Audio is King).\n"
     "        if (command.action === 'appearance-theme') { setTheme(command.theme); this.preferences.update({ theme: command.theme }); }\n"
     "        else { setForceDarkPages(command.enabled); this.preferences.update({ forceDarkPages: command.enabled }); }\n"
     "        break;\n"),
    # --- UI ---
    (HTML,
     'title="About VOID HORIZON and app updates"',
     'title="About VOID HORIZON, appearance and app updates"'),
    (HTML,
     '    <h3 id="about-updates-title">App updates</h3>\n',
     APPEARANCE_HTML + '    <h3 id="about-updates-title">App updates</h3>\n'),
    (UI,
     "/** App updates: the main process decides and words every state; this shows it and offers its actions. */\n",
     RENDER_APPEARANCE
     + "/** App updates: the main process decides and words every state; this shows it and offers its actions. */\n"),
    (UI,
     "  if (!state.aboutPanelOpen) return;\n  const versionLine = element('about-version');\n",
     "  if (!state.aboutPanelOpen) return;\n  renderAppearance(state.appearance);\n  const versionLine = element('about-version');\n"),
    (UI,
     "element('about-checks').addEventListener('change', (event) => {\n"
     "  void command({ action: 'app-update-checks', enabled: (event.target as HTMLInputElement).checked });\n"
     "});\n",
     "element('about-checks').addEventListener('change', (event) => {\n"
     "  void command({ action: 'app-update-checks', enabled: (event.target as HTMLInputElement).checked });\n"
     "});\n"
     "element('appearance-theme').addEventListener('change', (event) => {\n"
     "  const theme = (event.target as HTMLSelectElement).value;\n"
     "  if (theme === 'dark' || theme === 'light' || theme === 'system') void command({ action: 'appearance-theme', theme });\n"
     "});\n"
     "element('force-dark').addEventListener('change', (event) => {\n"
     "  void command({ action: 'force-dark-pages', enabled: (event.target as HTMLInputElement).checked });\n"
     "});\n"),
    (CSS,
     ".electron-mark{width:14px;height:14px;vertical-align:-2px;margin-right:4px;color:#9feaf9}",
     ".electron-mark{width:14px;height:14px;vertical-align:-2px;margin-right:4px;color:#9feaf9}" + LIGHT_CSS.rstrip('\n')),
]

apply('Appearance theme and force dark (source)', hunks)
