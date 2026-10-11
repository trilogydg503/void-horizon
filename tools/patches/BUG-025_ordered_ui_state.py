"""Keep newer authoritative events when an older IPC response arrives later."""
from patchlib import apply
apply('BUG-025_ordered_ui_state', [
('src/shared/browser.ts', 'export interface BrowserState {\n  fullscreen:', 'export interface BrowserState {\n  /** Monotonic per-window snapshot order, in-memory only. */\n  revision: number;\n  fullscreen:'),
('src/main/browser-shell.ts', '  private historyQuery =', '  private stateRevision = 0;\n  private historyQuery ='),
('src/main/browser-shell.ts', '      fullscreen: this.tabs.fullscreen.state(),', '      revision: ++this.stateRevision,\n      fullscreen: this.tabs.fullscreen.state(),'),
('src/ui/browser.ts', 'function render(state: BrowserState): void {\n  current = state;', 'function render(state: BrowserState): void {\n  if (current && state.revision < current.revision) return;\n  current = state;'),
('test/import/run.ts', "    await click(shell, 'bookmark-import-choose'); await wait(() => shell.state().bookmarkImport!.phase === 'idle');", "    const originalCommand = shell.command.bind(shell);\n    shell.command = async payload => {\n      const snapshot = await originalCommand(payload);\n      if (payload.action === 'bookmark-import-choose') await delay(150);\n      return snapshot;\n    };\n    await click(shell, 'bookmark-import-choose'); await wait(() => shell.state().bookmarkImport!.phase === 'idle');\n    await delay(250);\n    assert.equal(await evaluate(shell.ui.webContents, \"document.getElementById('bookmark-import-choose').disabled\"), false);\n    assert.equal(await evaluate(shell.ui.webContents, \"document.getElementById('bookmark-import-preview').hidden\"), true);\n    shell.command = originalCommand;\n    pass('a deliberately delayed choose response cannot overwrite the newer cancelled UI state');"),
])
