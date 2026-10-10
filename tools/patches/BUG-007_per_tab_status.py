"""BUG-007: status messages are scoped to the tab that produced them.

A load failure or address-policy explanation in one tab no longer appears on
every other tab. A tab's message clears on its next submission, back, forward
or reload, and is dropped when the tab is gone.
"""
from patchlib import apply

SHELL = 'src/main/browser-shell.ts'

apply('BUG-007', [
    (SHELL,
     "export class BrowserShell {\n",
     "const DEFAULT_MESSAGE = 'Phase 1a development preview';\n"
     "\n"
     "export class BrowserShell {\n"),
    (SHELL,
     "  private message = 'Phase 1a development preview';\n",
     "  private readonly messages = new Map<number, string>();\n"),
    (SHELL,
     "      activeId: this.tabs.active?.id ?? null, message: this.message, provider: this.provider,\n",
     "      activeId: this.tabs.active?.id ?? null, provider: this.provider,\n"
     "      message: this.messages.get(this.tabs.active?.id ?? 0) ?? DEFAULT_MESSAGE,\n"),
    (SHELL,
     "    const tab = this.tabs.active;\n"
     "    switch (command.action) {\n",
     "    const tab = this.tabs.active;\n"
     "    if (tab && (command.action === 'back' || command.action === 'forward' || command.action === 'reload')) this.messages.delete(tab.id);\n"
     "    switch (command.action) {\n"),
    (SHELL,
     "          this.message = 'Phase 1a development preview';\n",
     "          this.messages.delete(tab.id);\n"),
    (SHELL,
     "            this.message = 'Page could not load. Check the address or connection; HTTPS errors require explicit action.';\n",
     "            this.messages.set(tab.id, 'Page could not load. Check the address or connection; HTTPS errors require explicit action.');\n"),
    (SHELL,
     "        } catch (error: unknown) { this.message = error instanceof Error ? error.message : 'Invalid address'; }\n",
     "        } catch (error: unknown) { this.messages.set(tab.id, error instanceof Error ? error.message : 'Invalid address'); }\n"),
    (SHELL,
     "  private publish(): void {\n",
     "  private publish(): void {\n"
     "    for (const id of this.messages.keys()) if (!this.tabs.all.some((tab) => tab.id === id)) this.messages.delete(id);\n"),
])
