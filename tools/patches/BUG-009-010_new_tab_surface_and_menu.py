"""BUG-009: fresh tabs show a white about:blank page over the VOID new-tab surface.
BUG-010: Electron's default application menu is shown.

- A fresh tab (not a popup, idle, about:blank) keeps its view hidden, so the trusted
  UI's new-tab surface shows through; it is not focused. Load events re-run layout.
- The UI labels untitled tabs "New tab" (about:blank) or their URL, never "about:blank".
- No default menu: its DevTools/reload accelerators would target whichever contents
  has focus, including the trusted UI; browser shortcuts are handled by the shell.
Regressions are in test/shell/run.ts.
"""
from patchlib import apply

TABS = 'src/main/tabs.ts'
SHELL = 'src/main/browser-shell.ts'
HARDENING = 'src/main/hardening.ts'
UI = 'src/ui/browser.ts'
SHELL_TEST = 'test/shell/run.ts'

apply('BUG-009/010', [
    # --- BUG-009: fresh tabs reveal the new-tab surface ---------------------------
    (TABS,
     "/** True only for website tab contents created by a TabManager. */\n",
     "/** A tab nothing has been loaded into yet: its view stays hidden so the new-tab surface shows. */\n"
     "export function isFreshTab(tab: Tab): boolean {\n"
     "  const url = tab.contents.getURL();\n"
     "  return tab.openerId === undefined && !tab.contents.isLoading() && (url === '' || url === 'about:blank');\n"
     "}\n"
     "\n"
     "/** True only for website tab contents created by a TabManager. */\n"),
    (TABS,
     "    this.active?.contents.focus();\n",
     "    if (this.active && !isFreshTab(this.active)) this.active.contents.focus();\n"),
    (TABS,
     "    const changed = (): void => this.options.onChange?.();\n",
     "    const changed = (): void => { this.layout(); this.options.onChange?.(); };\n"),
    (TABS,
     "      const isActive = tab.id === this.activeId;\n"
     "      if (isActive) {\n",
     "      const isActive = tab.id === this.activeId && !isFreshTab(tab);\n"
     "      if (isActive) {\n"),
    (SHELL,
     "          tab.contents.focus();\n",
     "          if (url !== 'about:blank') tab.contents.focus();\n"),
    (UI,
     "    button.textContent = `${tab.audible ? '♪ ' : ''}${tab.loading ? '… ' : ''}${tab.title || 'New tab'}`;\n",
     "    // Chromium reports the URL as the title of untitled pages.\n"
     "    const label = tab.title && tab.title !== tab.url ? tab.title : !tab.url || tab.url === 'about:blank' ? 'New tab' : tab.url;\n"
     "    button.textContent = `${tab.audible ? '♪ ' : ''}${tab.loading ? '… ' : ''}${label}`;\n"),
    # --- BUG-010: no default application menu -----------------------------------
    (HARDENING,
     "import { app } from 'electron';\n",
     "import { app, Menu } from 'electron';\n"),
    (HARDENING,
     " *   TabManager installs the real popup policy on the tabs it owns.\n"
     " */\n",
     " *   TabManager installs the real popup policy on the tabs it owns.\n"
     " * - No default application menu: its DevTools/reload accelerators would act on\n"
     " *   whichever contents has focus, including the trusted UI. The shell owns shortcuts.\n"
     " */\n"),
    (HARDENING,
     "  app.enableSandbox();\n",
     "  app.enableSandbox();\n"
     "  Menu.setApplicationMenu(null);\n"),
    # --- regressions ------------------------------------------------------------
    (SHELL_TEST,
     "import { app, dialog, WebContentsView, type WebContents } from 'electron';\n",
     "import { app, dialog, Menu, WebContentsView, type WebContents } from 'electron';\n"),
    (SHELL_TEST,
     "    pass('UI shows the Shield lists reported by the main process');\n",
     "    pass('UI shows the Shield lists reported by the main process');\n"
     "\n"
     "    // BUG-009: a fresh tab shows the trusted new-tab surface, not a white page.\n"
     "    const fresh = shell.tabs.active!;\n"
     "    await wait(() => !fresh.contents.isLoading());\n"
     "    assert.equal(fresh.view.getVisible(), false);\n"
     "    assert.equal(await evaluate(ui, \"document.querySelector('.tab button').textContent\"), 'New tab');\n"
     "    // BUG-010: no default application menu.\n"
     "    assert.equal(Menu.getApplicationMenu(), null);\n"
     "    pass('fresh tabs show the VOID new-tab surface; no default application menu');\n"),
    (SHELL_TEST,
     "    assert.equal(await evaluate(first.contents, 'typeof window.horizon'), 'undefined');\n",
     "    assert.equal(first.view.getVisible(), true);\n"
     "    assert.equal(await evaluate(first.contents, 'typeof window.horizon'), 'undefined');\n"),
])
