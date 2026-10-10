"""BUG-005: closing the last tab must not reopen a tab into a closing window.

The close command awaits the tab's unload. If a window close began meanwhile
(or the window is already destroyed), do not create the replacement tab:
that either aborted the window close or threw "Object has been destroyed".
"""
from patchlib import apply

SHELL = 'src/main/browser-shell.ts'

apply('BUG-005', [
    (SHELL,
     "          await this.tabs.closeTab(command.id);\n"
     "          if (!this.tabs.all.length) this.tabs.createTab(this.profile);\n",
     "          await this.tabs.closeTab(command.id);\n"
     "          // A window close may have started while this tab unloaded; never reopen into it.\n"
     "          if (!this.tabs.all.length && !this.closing && !this.window.isDestroyed()) this.tabs.createTab(this.profile);\n"),
])
