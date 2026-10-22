"""Attach owned native text editing to UI and every adopted tab."""
from patchlib import already_applied, apply

already_applied('BUG-089 native text editing', [
    ('src/main/browser-shell.ts', 'this.editing = new TextEditing('),
    ('src/main/tabs.ts', 'this.options.onContents?.(contents);'),
])

apply('BUG-089 native text editing', [
    ('src/main/browser-shell.ts', "import { thirdPartyCookiesBlocked } from './cookie-policy';\n",
     "import { thirdPartyCookiesBlocked } from './cookie-policy';\nimport { TextEditing, type TextEditingBackend } from './text-editing';\n"),
    ('src/main/browser-shell.ts', '  readonly tabs: TabManager;\n', '  readonly tabs: TabManager;\n  private readonly editing: TextEditing;\n'),
    ('src/main/browser-shell.ts', 'schedule?: FilterSchedule } = {}) {', 'schedule?: FilterSchedule; editing?: TextEditingBackend } = {}) {'),
    ('src/main/browser-shell.ts', '    this.tabs = new TabManager(this.window, {',
     "    this.editing = new TextEditing(this.window, (contents) => contents === this.ui.webContents\n"
     "      || contents === this.tabs.active?.contents && this.openPanel() === undefined, profile.kind === 'private', windows.editing);\n"
     "    this.editing.attach(this.ui.webContents);\n"
     "    this.tabs = new TabManager(this.window, { onContents: (contents) => this.editing.attach(contents),"),
    ('src/main/browser-shell.ts', '  private publish(): void {\n', '  private publish(): void {\n    this.editing.refresh();\n'),
    ('src/main/tabs.ts', '    topInset?: number; onChange?: () => void; onInput?: (input: Input) => boolean;\n',
     '    topInset?: number; onChange?: () => void; onInput?: (input: Input) => boolean; onContents?: (contents: WebContents) => void;\n'),
    ('src/main/tabs.ts', '    this.tabs.set(tab.id, tab);\n', '    this.tabs.set(tab.id, tab);\n    this.options.onContents?.(contents);\n'),
    ('src/ui/index.html', '<span id="private-indicator" hidden>Private</span>',
     '<span id="private-indicator" hidden title="Private browsing; text you copy uses the shared Windows clipboard">Private</span>'),
])
