"""Owner request 2026-11-29: "Paste and go" on the address bar's right-click menu.

Right-click (or Shift+F10) in the address bar offers Paste and go next to Paste.
Main reads the clipboard as plain text (backend seam), cleans it as Chromium's
omnibox does, and hands it to the trusted UI, which puts it in the field and
submits it exactly like Enter. Website fields and other browser fields never
get the entry.

Run: python "tools\\patches\\paste_and_go.py"
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patchlib import apply  # noqa: E402

SHARED = 'src/shared/browser.ts'
PRELOAD = 'src/main/ui-preload.ts'
POLICY = 'src/main/text-edit-policy.ts'
EDITING = 'src/main/text-editing.ts'
SHELL = 'src/main/browser-shell.ts'
UI = 'src/ui/browser.ts'

HUNKS = [
    # Shared: channel, input limit, bridge member.
    (SHARED,
     "export const COMPLETION_CHANNEL = 'horizon:complete-address';\n",
     "export const COMPLETION_CHANNEL = 'horizon:complete-address';\n"
     "/** Main to trusted UI only: cleaned clipboard text for the address bar's Paste and go. */\n"
     "export const PASTE_AND_GO_CHANNEL = 'horizon:paste-and-go';\n"
     "/** Longest address-bar input the UI may submit, typed or pasted. */\n"
     "export const ADDRESS_INPUT_LIMIT = 4096;\n"),
    (SHARED,
     "  subscribe(listener: (state: BrowserState) => void): () => void;\n}\n",
     "  subscribe(listener: (state: BrowserState) => void): () => void;\n"
     "  /** Address bar Paste and go: main sends text the UI submits like Enter. */\n"
     "  onPasteAndGo(listener: (text: string) => void): () => void;\n}\n"),
    (SHARED,
     "typeof record['input'] === 'string' && record['input'].length <= 4096)",
     "typeof record['input'] === 'string' && record['input'].length <= ADDRESS_INPUT_LIMIT)"),

    # Preload: one-way listener, validated.
    (PRELOAD,
     "    return () => ipcRenderer.removeListener('horizon:state', handler);\n  },\n};\n",
     "    return () => ipcRenderer.removeListener('horizon:state', handler);\n  },\n"
     "  onPasteAndGo: (listener) => {\n"
     "    // ADDRESS_INPUT_LIMIT in shared/browser.ts.\n"
     "    const handler = (_event: Electron.IpcRendererEvent, text: unknown): void => { if (typeof text === 'string' && text.length <= 4096) listener(text); };\n"
     "    ipcRenderer.on('horizon:paste-and-go', handler);\n"
     "    return () => ipcRenderer.removeListener('horizon:paste-and-go', handler);\n"
     "  },\n};\n"),

    # Policy: clipboard text cleaning.
    (POLICY,
     "export type ImageAction = 'downloadImage' | 'copyImage';\n",
     "/**\n"
     " * Address bar Paste and go text, cleaned as Chromium's omnibox cleans a paste: whitespace runs that hold a\n"
     " * line break are removed (a link wrapped across lines joins up), other runs become one space, and the ends\n"
     " * are trimmed. Other control characters stay, so the address parser refuses them as it does typed input.\n"
     " */\n"
     "export function addressPasteText(raw: string): string {\n"
     "  return raw.replace(/\\s*[\\r\\n\\u2028\\u2029]\\s*/g, '').replace(/\\s+/g, ' ').trim();\n"
     "}\n\n"
     "export type ImageAction = 'downloadImage' | 'copyImage';\n"),

    # Text editing: seam, address bar hook, menu entry.
    (EDITING,
     "import { editItems, imageItems, linkItems, type EditAction, type LinkItem } from './text-edit-policy';",
     "import { addressPasteText, editItems, imageItems, linkItems, type EditAction, type LinkItem } from './text-edit-policy';"),
    (EDITING,
     "  copyText(text: string): void;\n  present(",
     "  copyText(text: string): void;\n"
     "  /** Reads plain text for the address bar's Paste and go: the only clipboard read. */\n"
     "  readText(): Promise<string>;\n"
     "  present("),
    (EDITING,
     "  openPrivate?: ((url: string) => void) | undefined;\n}\n",
     "  openPrivate?: ((url: string) => void) | undefined;\n}\n"
     "/** The trusted UI's address bar. Only its own focused field offers Paste and go. */\n"
     "export interface AddressBar {\n"
     "  contents: WebContents;\n"
     "  /** True when the address field is the trusted UI's focused element. */\n"
     "  focused(): Promise<boolean>;\n"
     "  /** Gives cleaned clipboard text to the address bar, which submits it like Enter. */\n"
     "  go(text: string): void;\n"
     "}\n"),
    (EDITING,
     "  copyText: (text) => { void clipboard.writeText(text).catch(() => undefined); },\n",
     "  copyText: (text) => { void clipboard.writeText(text).catch(() => undefined); },\n"
     "  readText: () => clipboard.readText(),\n"),
    (EDITING,
     "  private current: Ticket | undefined;\n"
     "  private disposed = false;\n",
     "  private current: Ticket | undefined;\n"
     "  /** An address-bar menu waiting to learn whether the address field is the focused one. */\n"
     "  private pending: Ticket | undefined;\n"
     "  private disposed = false;\n"),
    (EDITING,
     "    private readonly links?: LinkOpener) {\n",
     "    private readonly links?: LinkOpener, private readonly address?: AddressBar) {\n"),
    (EDITING,
     "    const invalidate = (): void => { if (this.current?.contents === contents) this.dismiss(); };\n",
     "    const invalidate = (): void => { if (this.current?.contents === contents || this.pending?.contents === contents) this.dismiss(); };\n"),
    (EDITING,
     "  private dismiss(): void { const ticket = this.current; this.current = undefined; ticket?.close?.(); }\n"
     "  private context(contents: WebContents, params: ContextMenuParams): void {\n"
     "    this.dismiss();\n"
     "    if (!params.frame || !this.available(contents)) return;\n"
     "    const ticket: Ticket = { contents, frame: params.frame, top: contents.mainFrame, url: params.frame.url };\n"
     "    if (!this.valid(ticket)) return;\n"
     "    const items: MenuItemConstructorOptions[] = [];\n",
     "  private dismiss(): void { this.pending = undefined; const ticket = this.current; this.current = undefined; ticket?.close?.(); }\n"
     "  private context(contents: WebContents, params: ContextMenuParams): void {\n"
     "    this.dismiss();\n"
     "    if (!params.frame || !this.available(contents)) return;\n"
     "    const ticket: Ticket = { contents, frame: params.frame, top: contents.mainFrame, url: params.frame.url };\n"
     "    if (!this.valid(ticket)) return;\n"
     "    const address = this.address;\n"
     "    if (!address || contents !== address.contents || !params.isEditable) { this.show(contents, params, ticket); return; }\n"
     "    // Owner request 2026-11-29: Paste and go, only on the trusted UI's address field. The menu waits for the\n"
     "    // UI to say which field is focused; a newer menu, a navigation or a close meanwhile drops this one.\n"
     "    this.pending = ticket;\n"
     "    const settle = (focused: boolean): void => {\n"
     "      if (this.pending !== ticket) return;\n"
     "      this.pending = undefined;\n"
     "      if (this.valid(ticket)) this.show(contents, params, ticket, focused ? address : undefined);\n"
     "    };\n"
     "    void address.focused().then(settle, () => settle(false));\n"
     "  }\n"
     "  private show(contents: WebContents, params: ContextMenuParams, ticket: Ticket, address?: AddressBar): void {\n"
     "    const items: MenuItemConstructorOptions[] = [];\n"),
    (EDITING,
     "        this.backend.execute(contents, item.action);\n"
     "      } });\n"
     "    }\n",
     "        this.backend.execute(contents, item.action);\n"
     "      } });\n"
     "      if (item.action === 'paste' && address) items.push({ label: 'Paste and go', enabled: item.enabled, click: () => {\n"
     "        if (this.current !== ticket || !item.enabled || !this.valid(ticket)) return;\n"
     "        // Plain text only. It is never logged or used as a label; the address bar parses it as typed input.\n"
     "        void this.backend.readText().then((raw) => {\n"
     "          const text = addressPasteText(raw);\n"
     "          if (text && !this.disposed && !address.contents.isDestroyed()) address.go(text);\n"
     "        }, () => undefined);\n"
     "      } });\n"
     "    }\n"),
    # show() is separate from context(): use the ticket's already-checked frame.
    (EDITING,
     "    ticket.close = this.backend.present(items, { window: this.owner, frame: params.frame,",
     "    ticket.close = this.backend.present(items, { window: this.owner, frame: ticket.frame,"),

    # Browser shell: wire the address bar.
    (SHELL,
     "import { STATE_CHANNEL, UI_URL, type BrowserCommand,",
     "import { ADDRESS_INPUT_LIMIT, PASTE_AND_GO_CHANNEL, STATE_CHANNEL, UI_URL, type BrowserCommand,"),
    (SHELL,
     "        openPrivate: profile.kind === 'normal' && windows.openPrivate ? (url) => this.openLinkPrivate(url) : undefined });\n"
     "    this.editing.attach(this.ui.webContents);\n",
     "        openPrivate: profile.kind === 'normal' && windows.openPrivate ? (url) => this.openLinkPrivate(url) : undefined },\n"
     "      { contents: this.ui.webContents, focused: () => this.addressFocused(), go: (text) => this.pasteAndGo(text) });\n"
     "    this.editing.attach(this.ui.webContents);\n"),
    (SHELL,
     "  private focusAddress(): void {\n",
     "  /** Is the trusted UI's address field focused? A fixed script; no page input is evaluated. */\n"
     "  private async addressFocused(): Promise<boolean> {\n"
     "    if (this.ui.webContents.isDestroyed()) return false;\n"
     "    return await this.ui.webContents.executeJavaScript(\"document.activeElement?.id === 'address'\") === true;\n"
     "  }\n\n"
     "  /**\n"
     "   * Address bar Paste and go: the UI puts the text in the field and submits it like Enter, so the same\n"
     "   * address parsing (HTTPS, search, .onion/.i2p refusal) and draft handling apply.\n"
     "   */\n"
     "  private pasteAndGo(text: string): void {\n"
     "    if (this.closing || this.window.isDestroyed() || this.ui.webContents.isDestroyed()) return;\n"
     "    if (text.length > ADDRESS_INPUT_LIMIT) {\n"
     "      const tab = this.tabs.active;\n"
     "      if (tab) { this.messages.set(tab.id, 'The copied text is too long for the address bar.'); this.publish(); }\n"
     "      return;\n"
     "    }\n"
     "    this.ui.webContents.send(PASTE_AND_GO_CHANNEL, text);\n"
     "  }\n\n"
     "  private focusAddress(): void {\n"),

    # Trusted UI: one submit path for Enter and Paste and go.
    (UI,
     "element('navigation').addEventListener('submit', (event) => {\n"
     "  event.preventDefault();\n"
     "  const input = addressCompletion.navigationInput(); addressCompletion.reset(); editing = false;\n"
     "  if (current?.activeId) drafts.delete(current.activeId);\n"
     "  void command({ action: 'navigate', input });\n"
     "});\n",
     "/** Enter and Paste and go submit the same way; the tab's typed draft is dropped. */\n"
     "function go(input: string): void {\n"
     "  addressCompletion.reset(); editing = false;\n"
     "  if (current?.activeId) drafts.delete(current.activeId);\n"
     "  void command({ action: 'navigate', input });\n"
     "}\n"
     "element('navigation').addEventListener('submit', (event) => {\n"
     "  event.preventDefault();\n"
     "  go(addressCompletion.navigationInput());\n"
     "});\n"),
    (UI,
     "horizon.subscribe(render);\n",
     "horizon.subscribe(render);\n"
     "horizon.onPasteAndGo((text) => { address.value = text; go(text); });\n"),
]

if __name__ == '__main__':
    apply('paste_and_go', HUNKS)
