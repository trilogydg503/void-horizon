from patchlib import apply
apply('feature_download_status', [
    ('src/main/download-history.ts', '  private clearPending = false;', '  private clearPending = false;\n  private changed: (() => void) | undefined;'),
    ('src/main/download-history.ts', '  clearDamagedCopies(): void { this.clearPending = true; }', '  onStatusChanged(changed: () => void): void { this.changed = changed; }\n  clearDamagedCopies(): void { this.clearPending = true; }'),
    ('src/main/download-history.ts', '    const rows = this.pending().map', '    const before = this.notice;\n    const rows = this.pending().map'),
    ('src/main/download-history.ts', '    } catch (error: unknown) { this.writeError = `Download history could not be saved (${errorCode(error)}). Changes last for this run only.`; }',
     '    } catch (error: unknown) { this.writeError = `Download history could not be saved (${errorCode(error)}). Changes last for this run only.`; }\n    if (before !== this.notice) this.changed?.();'),
    ('src/main/downloads.ts', '    this.history = store;', '    this.history = store; store.onStatusChanged(() => this.notifyOwners());'),
    ('src/main/downloads.ts', "    entry.state.canResume = entry.item.canResume(); this.owners.get(owner)?.changed();\n  }\n\n  resume(owner:",
     "    entry.state.canResume = entry.item.canResume();\n    entry.state.detail = 'Paused. Resume may restart from zero if the server does not support resuming.';\n    this.owners.get(owner)?.changed();\n  }\n\n  resume(owner:"),
    ('src/main/downloads.ts', "    entry.item.resume(); entry.state.status = entry.item.isPaused() ? 'paused' : 'progressing';", "    entry.item.resume(); entry.state.status = entry.item.isPaused() ? 'paused' : 'progressing';\n    entry.state.detail = this.pendingDetail(entry);"),
    ('src/ui/browser.ts', "['name', 'source', 'initiator', 'progress', 'detail']", "['name', 'source', 'initiator', 'time', 'progress', 'detail']"),
    ('src/ui/browser.ts', "    label('initiator', `Started by: ${download.initiator}`);", "    label('initiator', `Started by: ${download.initiator}`);\n    label('time', download.startedAt ? `Started ${new Date(download.startedAt).toLocaleString()}` : '');"),
])
