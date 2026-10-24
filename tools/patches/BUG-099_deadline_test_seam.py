"""Use a short test idle deadline through the same production AppUpdater code."""
from patchlib import apply
apply('BUG-099 idle deadline test seam', [
    ('src/main/update/app-updater.ts',
     '  readonly firstCheckMs?: number; readonly intervalMs?: number;',
     '  /** Internal test seam; production retains the 60-second inactivity limit. */\n  readonly downloadIdleMs?: number;\n  readonly firstCheckMs?: number; readonly intervalMs?: number;'),
    ('src/main/update/app-updater.ts',
     "this.run('download', DOWNLOAD_IDLE_MS,", "this.run('download', this.options.downloadIdleMs ?? DOWNLOAD_IDLE_MS,"),
])
