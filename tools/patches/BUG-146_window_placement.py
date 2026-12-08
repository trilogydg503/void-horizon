"""BUG-146: YouTube Shorts cut off at 100 % zoom (owner photos 2026-12-07).

Every window opened at a fixed 1280x800 and nothing remembered a resize, move or Maximize.
On the owner's 1440x900 (200 %) display that left 633 px of page under the 132 px header;
YouTube's Shorts player stops shrinking at 315x576 and needs 632 px, so any smaller or
shifted window cut it off. Brave opens near full height and remembers its window.

- New src/main/window-placement.ts (geometry + window.json store; written as a new file).
- BrowserShell takes an optional placement (initial bounds/maximized, remember callback),
  samples restored bounds and maximized state while neither minimized nor fullscreen, and
  remembers them when the window closes. Shells built directly (tests) keep 1280x800.
- BrowserWindows resolves the normal window from the saved placement or the full-height
  default, fitted to a current display; private windows cascade beside the normal window
  and never save.
- main.ts opens the store in the normal profile's userData.

Run: python "tools\\patches\\BUG-146_window_placement.py"
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patchlib import apply  # noqa: E402

SHELL = 'src/main/browser-shell.ts'
WINDOWS = 'src/main/browser-windows.ts'
MAIN = 'src/main/main.ts'

HUNKS = [
    # Shell: the placement option, the window built from it, sampling and remembering.
    (SHELL,
     "import { FULLSCREEN_STRIP_HEIGHT } from './fullscreen';\n",
     "import { FULLSCREEN_STRIP_HEIGHT } from './fullscreen';\n"
     "import type { Placement } from './window-placement';\n"),
    (SHELL,
     "  private readonly unregisterSerial: () => void;\n",
     "  private readonly unregisterSerial: () => void;\n"
     "  /** BUG-146: restored bounds and maximized state last seen while neither minimized nor fullscreen. */\n"
     "  private lastPlacement: Placement;\n"),
    (SHELL,
     "editing?: TextEditingBackend } = {}) {\n",
     "editing?: TextEditingBackend;\n"
     "      placement?: { initial: Placement; remember?: (placement: Placement) => void } } = {}) {\n"),
    (SHELL,
     "    this.window = new BaseWindow({ title: profile.kind === 'private' ? 'VOID HORIZON — Private window' : 'VOID HORIZON', icon: path.join(root, 'assets/icons/void-horizon.ico'), width: 1280, height: 800, minWidth: 640, minHeight: 400, backgroundColor: windowBackground() });\n",
     "    // BUG-146: the window manager says where this window opens. A shell built directly (tests) keeps 1280x800, centred.\n"
     "    const initial = windows.placement?.initial;\n"
     "    this.window = new BaseWindow({ title: profile.kind === 'private' ? 'VOID HORIZON — Private window' : 'VOID HORIZON', icon: path.join(root, 'assets/icons/void-horizon.ico'), ...(initial?.bounds ?? { width: 1280, height: 800 }), show: initial?.maximized !== true, minWidth: 640, minHeight: 400, backgroundColor: windowBackground() });\n"
     "    // maximize() also shows the window, but without the focus a newly shown window gets.\n"
     "    if (initial?.maximized === true) { this.window.maximize(); this.window.focus(); }\n"
     "    this.lastPlacement = { bounds: initial?.bounds ?? this.window.getBounds(), maximized: initial?.maximized === true };\n"),
    (SHELL,
     "    this.window.on('maximize', layout);\n"
     "    layout();\n",
     "    this.window.on('maximize', layout);\n"
     "    layout();\n"
     "    const sample = (): void => this.samplePlacement();\n"
     "    this.window.on('resize', sample); this.window.on('moved', sample); this.window.on('maximize', sample);\n"
     "    this.window.on('unmaximize', sample); this.window.on('restore', sample); this.window.on('leave-full-screen', sample);\n"
     "    sample();\n"),
    (SHELL,
     "      if (this.closing) return;\n"
     "      this.saveTabs(); this.savedSession?.flush();\n"
     "      this.closing = true;\n",
     "      if (this.closing) return;\n"
     "      this.saveTabs(); this.savedSession?.flush();\n"
     "      this.samplePlacement(); windows.placement?.remember?.(this.lastPlacement);\n"
     "      this.closing = true;\n"),
    (SHELL,
     "  private layoutUi(): void {\n",
     "  /** BUG-146: where this window is (restored bounds) and whether it is maximized. */\n"
     "  get placement(): Placement { this.samplePlacement(); return this.lastPlacement; }\n\n"
     "  private samplePlacement(): void {\n"
     "    // Minimized and fullscreen windows report bounds that are not where the window returns to; keep the last real ones.\n"
     "    if (this.window.isDestroyed() || this.window.isMinimized() || this.window.isFullScreen()) return;\n"
     "    this.lastPlacement = { bounds: this.window.getNormalBounds(), maximized: this.window.isMaximized() };\n"
     "  }\n\n"
     "  private layoutUi(): void {\n"),

    # Window manager: resolve the normal window from the store, cascade private windows.
    (WINDOWS,
     "import { webContents } from 'electron';\n",
     "import { screen, webContents } from 'electron';\n"),
    (WINDOWS,
     "import type { ShieldStatus } from '../shared/browser';\n",
     "import type { ShieldStatus } from '../shared/browser';\n"
     "import { cascadePlacement, resolvePlacement, type Placement, type Rect, type WindowPlacementStore } from './window-placement';\n"),
    (WINDOWS,
     "preferences?: PreferenceStore; updater?: FilterUpdater; schedule?: FilterSchedule; appUpdater?: AppUpdater; library?: Library; savedSession?: SessionStore;\n",
     "preferences?: PreferenceStore; updater?: FilterUpdater; schedule?: FilterSchedule; appUpdater?: AppUpdater; library?: Library; savedSession?: SessionStore;\n"
     "      /** BUG-146: the normal window's remembered size, position and maximized state. */\n"
     "      placement?: WindowPlacementStore;\n"),
    (WINDOWS,
     "  refreshNormal(): void { this.normal?.refresh(); }\n",
     "  refreshNormal(): void { this.normal?.refresh(); }\n\n"
     "  /** BUG-146: the displays' work areas now (they change when monitors or scaling change). */\n"
     "  private displays(): { areas: Rect[]; primary: Rect } {\n"
     "    return { areas: screen.getAllDisplays().map((display) => display.workArea), primary: screen.getPrimaryDisplay().workArea };\n"
     "  }\n"),
    (WINDOWS,
     "    const shell = new BrowserShell(this.root, this.profile, this.status, this.stores.preferences,\n"
     "      this.stores.updater, this.stores.library, this.stores.savedSession, { schedule: this.stores.schedule, appUpdater: this.stores.appUpdater, openPrivate: (input) => this.openPrivate(input).then(() => undefined) });\n",
     "    const { areas, primary } = this.displays(); const store = this.stores.placement;\n"
     "    const placement = { initial: resolvePlacement(store?.saved, areas, primary), remember: (value: Placement) => { store?.remember(value); } };\n"
     "    const shell = new BrowserShell(this.root, this.profile, this.status, this.stores.preferences,\n"
     "      this.stores.updater, this.stores.library, this.stores.savedSession, { schedule: this.stores.schedule, appUpdater: this.stores.appUpdater, openPrivate: (input) => this.openPrivate(input).then(() => undefined), placement });\n"),
    (WINDOWS,
     "    const shell = new BrowserShell(this.root, profile, this.status, undefined, undefined,\n"
     "      undefined, undefined, { openPrivate: (input) => this.openPrivate(input).then(() => undefined) });\n",
     "    // Private windows open beside the normal window and never save a placement.\n"
     "    const { areas, primary } = this.displays();\n"
     "    const source = this.normal && !this.normal.window.isDestroyed() ? this.normal.placement : undefined;\n"
     "    const initial = source ? cascadePlacement(source, areas, primary) : resolvePlacement(this.stores.placement?.saved, areas, primary);\n"
     "    const shell = new BrowserShell(this.root, profile, this.status, undefined, undefined,\n"
     "      undefined, undefined, { openPrivate: (input) => this.openPrivate(input).then(() => undefined), placement: { initial } });\n"),

    # Startup: the store lives beside the other normal-profile files.
    (MAIN,
     "import { SessionStore } from './session-restore';\n",
     "import { SessionStore } from './session-restore';\n"
     "import { WindowPlacementStore } from './window-placement';\n"),
    (MAIN,
     "  const savedSession = SessionStore.open(app.getPath('userData'));\n",
     "  const savedSession = SessionStore.open(app.getPath('userData'));\n"
     "  const placement = WindowPlacementStore.open(app.getPath('userData'));\n"),
    (MAIN,
     "  windows = new BrowserWindows(root, profile, startup.status, { preferences, updater, schedule, appUpdater, library, savedSession,\n",
     "  windows = new BrowserWindows(root, profile, startup.status, { preferences, updater, schedule, appUpdater, library, savedSession, placement,\n"),
]

if __name__ == '__main__':
    apply('BUG-146_window_placement', HUNKS)
