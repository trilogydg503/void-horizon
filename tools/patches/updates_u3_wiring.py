"""U3 (docs/UPDATES.md): create the app updater and route its About-panel commands."""
from patchlib import apply

MAIN = 'src/main/main.ts'
WINDOWS = 'src/main/browser-windows.ts'
SHELL = 'src/main/browser-shell.ts'

apply('Updates U3 wiring', [
    (MAIN,
     "import { registerUiScheme } from './ui-protocol';\n",
     "import { registerUiScheme } from './ui-protocol';\n"
     "import { createAppUpdater } from './update/setup';\n"),
    (MAIN,
     "  windows = new BrowserWindows(root, profile, startup.status, { preferences, updater, schedule, library, savedSession,\n",
     "  // App updates from the owner's home share (docs/UPDATES.md): opt-in checks, owner-initiated restart only.\n"
     "  const appUpdater = createAppUpdater(root, { onChange: () => windows?.refreshNormal(), privateWindows: () => windows?.privateWindows.length ?? 0 });\n"
     "  app.once('will-quit', () => { appUpdater.willQuit(); appUpdater.dispose(); });\n"
     "  windows = new BrowserWindows(root, profile, startup.status, { preferences, updater, schedule, appUpdater, library, savedSession,\n"),
    (MAIN,
     "  await windows.revealNormal(target);\n",
     "  await windows.revealNormal(target);\n"
     "  // After the window exists: a waiting restart helper learns this version started.\n"
     "  appUpdater.start();\n"),

    (WINDOWS,
     "import type { FilterUpdater } from './shield/filter-updates';\n",
     "import type { FilterUpdater } from './shield/filter-updates';\n"
     "import type { AppUpdater } from './update/app-updater';\n"),
    (WINDOWS,
     "      preferences?: PreferenceStore; updater?: FilterUpdater; schedule?: FilterSchedule; library?: Library; savedSession?: SessionStore;\n",
     "      preferences?: PreferenceStore; updater?: FilterUpdater; schedule?: FilterSchedule; appUpdater?: AppUpdater; library?: Library; savedSession?: SessionStore;\n"),
    (WINDOWS,
     "{ schedule: this.stores.schedule, openPrivate: () => this.openPrivate().then(() => undefined) });\n",
     "{ schedule: this.stores.schedule, appUpdater: this.stores.appUpdater, openPrivate: () => this.openPrivate().then(() => undefined) });\n"),

    (SHELL,
     "import type { FilterSchedule } from './shield/filter-schedule';\n",
     "import type { FilterSchedule } from './shield/filter-schedule';\n"
     "import type { AppUpdater } from './update/app-updater';\n"),
    (SHELL,
     "type PanelKind = 'shield' | 'downloads' | 'bookmarks' | 'history' | 'page-tools' | 'share';\n",
     "type PanelKind = 'shield' | 'downloads' | 'bookmarks' | 'history' | 'page-tools' | 'share' | 'about';\n"),
    (SHELL,
     "private readonly windows: { openPrivate?: () => Promise<void>; schedule?: FilterSchedule; editing?: TextEditingBackend } = {}) {\n",
     "private readonly windows: { openPrivate?: () => Promise<void>; schedule?: FilterSchedule; appUpdater?: AppUpdater; editing?: TextEditingBackend } = {}) {\n"),
    (SHELL,
     "      cookies: { available: this.profile.kind === 'normal' && this.preferences !== undefined, saved: this.preferences?.values.blockThirdPartyCookies ?? false, active: thirdPartyCookiesBlocked() },\n",
     "      cookies: { available: this.profile.kind === 'normal' && this.preferences !== undefined, saved: this.preferences?.values.blockThirdPartyCookies ?? false, active: thirdPartyCookiesBlocked() },\n"
     "      aboutPanelOpen: panel === 'about', appUpdate: this.windows.appUpdater?.state ?? null,\n"),
    (SHELL,
     "      case 'share-panel': this.shareNotice = ''; this.setPanel(command.open, 'share'); break;\n",
     "      case 'share-panel': this.shareNotice = ''; this.setPanel(command.open, 'share'); break;\n"
     "      case 'about-panel': this.setPanel(command.open, 'about'); break;\n"
     "      case 'app-update-check': case 'app-update-checks': case 'app-update-restart': case 'app-update-rollback': {\n"
     "        const updater = this.windows.appUpdater;\n"
     "        // Only from the open About panel of the normal window; the updater also checks its own state.\n"
     "        if (!updater || this.profile.kind !== 'normal' || this.openPanel() !== 'about') throw new Error('Open About VOID HORIZON first');\n"
     "        if (command.action === 'app-update-check') void updater.check();\n"
     "        else if (command.action === 'app-update-checks') updater.setChecks(command.enabled);\n"
     "        else if (command.action === 'app-update-restart') await updater.restart();\n"
     "        else await updater.rollback();\n"
     "        break;\n"
     "      }\n"),
])
