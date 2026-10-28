from patchlib import apply
apply('feature_download_history_clear', [
    ('src/main/download-history.ts', '  private pending: (() => readonly DownloadState[]) | undefined;', '  private pending: (() => readonly DownloadState[]) | undefined;\n  private clearPending = false;'),
    ('src/main/download-history.ts', '  flush(): void {', '  clearDamagedCopies(): void { this.clearPending = true; }\n  flush(): void {'),
    ('src/main/download-history.ts', "      for (const name of asideCopies(this.directory, 'downloads')) fs.rmSync(path.join(this.directory, name), { force: true });", "      if (this.clearPending) for (const name of asideCopies(this.directory, 'downloads')) fs.rmSync(path.join(this.directory, name), { force: true });"),
    ('src/main/download-history.ts', "      this.records = rows; this.pending = undefined; this.writeError = '';", "      this.records = rows; this.pending = undefined; this.writeError = ''; this.clearPending = false;"),
    ('src/main/downloads.ts', '    this.flushHistory(); this.owners.get(owner)?.changed();', '    this.history?.clearDamagedCopies(); this.flushHistory(); this.owners.get(owner)?.changed();'),
])
