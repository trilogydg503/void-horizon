"""U3 (docs/UPDATES.md): app-update state and commands in the trusted UI contract."""
from patchlib import apply

FILE = 'src/shared/browser.ts'

apply('Updates U3 shared types', [
    (FILE,
     "  | { action: 'permission-revoke'; top: string; origin: string; kind: PermissionKind };\n",
     "  | { action: 'permission-revoke'; top: string; origin: string; kind: PermissionKind }\n"
     "  | { action: 'about-panel'; open: boolean }\n"
     "  | { action: 'app-update-check' | 'app-update-restart' | 'app-update-rollback' }\n"
     "  | { action: 'app-update-checks'; enabled: boolean };\n"),
    (FILE,
     "export interface FullscreenState { window: boolean; pageId: number | null; origin: string }\n",
     "export interface FullscreenState { window: boolean; pageId: number | null; origin: string }\n"
     "/** App updates from the owner's home network share (docs/UPDATES.md). Normal window only. */\n"
     "export interface AppUpdateState {\n"
     "  version: string; electron: string;\n"
     "  /** False when this copy was not installed from a share (source, release folder): it never updates itself. */\n"
     "  installed: boolean;\n"
     "  /** The share this copy was installed from, for display; '' when not installed. */\n"
     "  share: string;\n"
     "  /** The owner's choice in install.json: check the share automatically. */\n"
     "  checks: boolean;\n"
     "  status: 'unavailable' | 'idle' | 'checking' | 'current' | 'downloading' | 'ready' | 'failed' | 'restarting';\n"
     "  /** A complete sentence; never claims more than happened. */\n"
     "  detail: string;\n"
     "  /** The newer version being downloaded or ready to apply; '' otherwise. */\n"
     "  pending: string;\n"
     "  /** Download progress, 0 to 1. */\n"
     "  progress: number;\n"
     "  checkedAt: string; nextCheckAt: string;\n"
     "  /** The kept older version Use previous version switches to; '' when none. */\n"
     "  previous: string;\n"
     "  /** What the last restart helper reported (updated, reverted, rolled back); '' when nothing new. */\n"
     "  lastResult: string;\n"
     "}\n"),
    (FILE,
     "  /** Third-party cookie blocking: the saved choice (normal profile) and this launch's actual state. */\n"
     "  cookies: { available: boolean; saved: boolean; active: boolean };\n",
     "  /** Third-party cookie blocking: the saved choice (normal profile) and this launch's actual state. */\n"
     "  cookies: { available: boolean; saved: boolean; active: boolean };\n"
     "  aboutPanelOpen: boolean;\n"
     "  /** Null in private windows and windows without an app updater. */\n"
     "  appUpdate: AppUpdateState | null;\n"),
    (FILE,
     "    case 'permissions-clear':\n"
     "      if (keys === 'action') return { action: 'permissions-clear' };\n"
     "      break;\n",
     "    case 'permissions-clear':\n"
     "      if (keys === 'action') return { action: 'permissions-clear' };\n"
     "      break;\n"
     "    case 'app-update-check': case 'app-update-restart': case 'app-update-rollback':\n"
     "      if (keys === 'action') return { action: record['action'] };\n"
     "      break;\n"
     "    case 'app-update-checks':\n"
     "      if (keys === 'action,enabled' && typeof record['enabled'] === 'boolean') return { action: 'app-update-checks', enabled: record['enabled'] };\n"
     "      break;\n"
     "    case 'about-panel':\n"
     "      if (keys === 'action,open' && typeof record['open'] === 'boolean') return { action: 'about-panel', open: record['open'] };\n"
     "      break;\n"),
])
