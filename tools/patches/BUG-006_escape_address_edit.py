"""BUG-006: Escape in the address bar must discard an edit before stopping a load.

The main process no longer turns Escape from the trusted UI into "stop"; the UI
decides: discard an address edit first, otherwise stop the loading tab.
Escape pressed inside a website still stops loading via the main process.
"""
from patchlib import apply

SHELL = 'src/main/browser-shell.ts'
UI = 'src/ui/browser.ts'

apply('BUG-006', [
    (SHELL,
     "this.ui.webContents.on('before-input-event', (event, input) => { if (this.shortcut(input)) event.preventDefault(); });",
     "this.ui.webContents.on('before-input-event', (event, input) => { if (this.shortcut(input, true)) event.preventDefault(); });"),
    (SHELL,
     "  private shortcut(input: Input): boolean {\n",
     "  private shortcut(input: Input, fromUi = false): boolean {\n"),
    (SHELL,
     "    else if (key === 'escape' && this.tabs.active?.contents.isLoading()) command = { action: 'stop' };\n",
     "    // The trusted UI handles its own Escape so an address edit is discarded before loading stops.\n"
     "    else if (key === 'escape' && !fromUi && this.tabs.active?.contents.isLoading()) command = { action: 'stop' };\n"),
    (UI,
     "address.addEventListener('keydown', (event) => {\n"
     "  if (event.key === 'Escape') { editing = false; if (current?.activeId) drafts.delete(current.activeId); if (current) render(current); address.blur(); }\n"
     "});\n",
     "// Capture phase: Escape discards an address edit first; otherwise it stops a loading page.\n"
     "document.addEventListener('keydown', (event) => {\n"
     "  if (event.key !== 'Escape') return;\n"
     "  const id = current?.activeId;\n"
     "  if (event.target === address && id && (editing || drafts.has(id))) {\n"
     "    editing = false; drafts.delete(id); if (current) render(current); address.blur();\n"
     "  } else if (current?.tabs.some((tab) => tab.id === id && tab.loading)) void command({ action: 'stop' });\n"
     "}, true);\n"),
])
