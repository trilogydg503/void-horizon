"""Owner request 2026-11-29: open a download from the Downloads panel, next to Show in folder.

A completed row gets an Open button. Main checks the file is still where it was saved
(moved or offline files are explained, as for Show in folder, BUG-126), then asks
Windows to open it with its default app. Programs, scripts, installers, shortcuts and
disk images (download-open.ts) first show a VOID HORIZON confirmation whose default
is Cancel. Nothing is ever opened without the click; the command needs the Downloads
panel open and a row owned by that window.

Run: python "tools\\patches\\open_download.py"
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patchlib import apply  # noqa: E402

SHARED = 'src/shared/browser.ts'
DOWNLOADS = 'src/main/downloads.ts'
SHELL = 'src/main/browser-shell.ts'
UI = 'src/ui/browser.ts'

HUNKS = [
    # Shared: command union and validator.
    (SHARED,
     "  | { action: 'download-cancel' | 'download-retry' | 'download-save-again' | 'download-reveal' | 'download-pause'",
     "  | { action: 'download-cancel' | 'download-retry' | 'download-save-again' | 'download-reveal' | 'download-open' | 'download-pause'"),
    (SHARED,
     "    case 'activate': case 'close': case 'download-cancel': case 'download-retry': case 'download-save-again': case 'download-reveal': case 'download-pause':",
     "    case 'activate': case 'close': case 'download-cancel': case 'download-retry': case 'download-save-again': case 'download-reveal': case 'download-open': case 'download-pause':"),

    # Downloads: import, generic offline message, open().
    (DOWNLOADS,
     "import { errorCode } from './json-file';\n",
     "import { errorCode } from './json-file';\n"
     "import { openPromptName, opensAsProgram } from './download-open';\n"),
    (DOWNLOADS,
     "Try Show in folder again once it is connected.';",
     "Try again once it is connected.';"),
    (DOWNLOADS,
     "  /** Opens the next Save As dialog for a window; dialogs never stack. */\n",
     "  /**\n"
     "   * Downloads → Open, only after the owner's click: Windows opens the completed file with its default app.\n"
     "   * Programs, scripts, shortcuts, installers and disk images ask first (Cancel is the default). A moved or\n"
     "   * offline file is explained as for Show in folder. Windows' own checks for Internet-marked files are expected to follow.\n"
     "   */\n"
     "  async open(owner: number, id: number): Promise<void> {\n"
     "    const entry = this.owned(owner, id); const file = entry.state.path;\n"
     "    const current = (): boolean => this.entries.get(id) === entry && entry.owner === owner && entry.state.path === file && entry.state.status === 'completed' && !entry.state.choosing;\n"
     "    if (!file || !current()) throw new Error('The completed file is no longer available');\n"
     "    const found = await recordedFile(file);\n"
     "    // The row can change, be cleared, or lose its window while Windows answers.\n"
     "    if (!current()) throw new Error('The completed file is no longer available');\n"
     "    if (found !== 'file') {\n"
     "      if (found === 'unavailable') entry.state.detail = UNREACHABLE;\n"
     "      else { entry.state.path = ''; entry.state.detail = MOVED; }\n"
     "      this.owners.get(owner)?.changed(); return;\n"
     "    }\n"
     "    if (opensAsProgram(file)) {\n"
     "      const handlers = this.folderOwner(owner);\n"
     "      this.dialogs.add(owner);\n"
     "      let response: number;\n"
     "      try {\n"
     "        ({ response } = await dialog.showMessageBox(handlers.window, {\n"
     "          type: 'warning', title: 'Open this file?', buttons: ['Cancel', 'Open'], defaultId: 0, cancelId: 0, noLink: true,\n"
     "          message: `Open ${openPromptName(file)}?`,\n"
     "          detail: `This kind of file can run a program on this PC: programs, installers, scripts, shortcuts and disk images. Only open it if you trust where it came from.\\n\\nSource: ${entry.state.source}`,\n"
     "        }));\n"
     "      } finally { this.dialogs.delete(owner); this.pump(owner); }\n"
     "      if (response !== 1 || handlers.window.isDestroyed()) return;\n"
     "      if (!current()) throw new Error('The completed file is no longer available');\n"
     "    }\n"
     "    const failure = await shell.openPath(file);\n"
     "    if (failure && current()) { entry.state.detail = `Windows could not open it: ${failure}`; this.owners.get(owner)?.changed(); }\n"
     "  }\n\n"
     "  /** Opens the next Save As dialog for a window; dialogs never stack. */\n"),

    # Browser shell: the command, only with Downloads open.
    (SHELL,
     "      case 'download-reveal': await this.profile.downloads.reveal(this.downloadOwner, command.id); break;\n",
     "      case 'download-reveal': await this.profile.downloads.reveal(this.downloadOwner, command.id); break;\n"
     "      case 'download-open':\n"
     "        if (this.openPanel() !== 'downloads' || this.closing || this.window.isDestroyed()) throw new Error('Open Downloads first');\n"
     "        await this.profile.downloads.open(this.downloadOwner, command.id); break;\n"),

    # Trusted UI: Open next to Show in folder, for completed files only.
    (UI,
     "['download-save-again', 'Save again…'], ['download-reveal', 'Show in folder']] as const) {",
     "['download-save-again', 'Save again…'], ['download-open', 'Open'], ['download-reveal', 'Show in folder']] as const) {"),
    (UI,
     "    const reveal = row.querySelector<HTMLButtonElement>('[data-action=\"download-reveal\"]')!;\n",
     "    row.querySelector<HTMLButtonElement>('[data-action=\"download-open\"]')!.hidden = download.status !== 'completed' || download.choosing || !download.path;\n"
     "    const reveal = row.querySelector<HTMLButtonElement>('[data-action=\"download-reveal\"]')!;\n"),
]

if __name__ == '__main__':
    apply('open_download', HUNKS)
