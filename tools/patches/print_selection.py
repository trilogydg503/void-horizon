"""Owner request 2026-12-05: highlight text, right-click, Print selection.

Selected text on a website page (outside editable fields) gets a "Print selection"
entry at the end of the page menu. Clicking it hands Chromium's selection text to
the backend seam, which prints it as plain text through the Windows print dialog
(src/main/selection-print.ts: own in-memory session, JavaScript and images off,
default-src 'none', zero-size view inside the browser window). The text never
becomes a menu label and is never logged. Trusted UI and viewer pages get none.

Run: python "tools\\patches\\print_selection.py"
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patchlib import apply  # noqa: E402

POLICY = 'src/main/text-edit-policy.ts'
EDITING = 'src/main/text-editing.ts'

HUNKS = [
    # Policy: limit and the menu entry rule.
    (POLICY,
     "export type ImageAction = 'downloadImage' | 'copyImage';\n",
     "/**\n"
     " * Print selection's ceiling in UTF-16 units: roughly 150 printed pages. Chromium hands over the whole\n"
     " * selection (293,409 characters measured on Electron 45.6.0), so the cap is ours. Worst case, every\n"
     " * character is `&` (5 bytes escaped) and the base64 print page still fits Chromium's 2 MiB URL limit.\n"
     " */\n"
     "export const SELECTION_PRINT_LIMIT = 256 * 1024;\n"
     "export interface PrintItem { label: string; enabled: boolean }\n\n"
     "/**\n"
     " * Print selection (owner request 2026-12-05): highlighted text on a website page, outside editable fields,\n"
     " * as in Chrome. The text never becomes a label. Trusted UI and viewer pages get none (viewers have Print).\n"
     " */\n"
     "export function printSelectionItem(params: Pick<ContextMenuParams, 'isEditable' | 'selectionText'>, page: string): PrintItem | undefined {\n"
     "  if (params.isEditable || !params.selectionText.trim() || !isWebUrl(page)) return undefined;\n"
     "  const fits = params.selectionText.length <= SELECTION_PRINT_LIMIT;\n"
     "  return { label: fits ? 'Print selection' : 'Print selection (too long)', enabled: fits };\n"
     "}\n\n"
     "export type ImageAction = 'downloadImage' | 'copyImage';\n"),

    # Text editing: imports, seam, native backend, menu entry.
    (EDITING,
     "import { addressPasteText, editItems, imageItems, linkItems, type EditAction, type LinkItem } from './text-edit-policy';\n",
     "import { printSelection } from './selection-print';\n"
     "import { addressPasteText, editItems, imageItems, linkItems, printSelectionItem, type EditAction, type LinkItem } from './text-edit-policy';\n"),
    (EDITING,
     "  readText(): Promise<string>;\n",
     "  readText(): Promise<string>;\n"
     "  /** Prints highlighted website text, as plain text, through the Windows print dialog owned by `owner`. */\n"
     "  printText(owner: BaseWindow, text: string): void;\n"),
    (EDITING,
     "  readText: () => clipboard.readText(),\n",
     "  readText: () => clipboard.readText(),\n"
     "  printText: (owner, text) => { void printSelection(owner, text); },\n"),
    (EDITING,
     "      } });\n"
     "    }\n"
     "    this.current = ticket;\n",
     "      } });\n"
     "    }\n"
     "    // Owner request 2026-12-05: Print selection, last, in its own group.\n"
     "    const print = printSelectionItem(params, ticket.top.url);\n"
     "    if (print) items.push({ type: 'separator' }, { label: print.label, enabled: print.enabled, click: () => {\n"
     "      if (this.current !== ticket || !print.enabled || !this.valid(ticket)) return;\n"
     "      // The selection Chromium reported for this menu. It is never logged or used as a label.\n"
     "      this.backend.printText(this.owner, params.selectionText);\n"
     "    } });\n"
     "    this.current = ticket;\n"),
]

if __name__ == '__main__':
    apply('print_selection', HUNKS)
