"""Owner request 2026-12-07: rearrange tabs ("right now each tab is static").

Main process: TabManager.move(id, index) reorders the window's tabs. Nothing loads, gains
focus or becomes active; saved tabs, Ctrl+1-9 and Ctrl+Tab follow the new order. IPC: an
exact-shape 'move-tab' command; the shell checks ownership and range. Keyboard:
Ctrl+Shift+PageUp / PageDown moves the selected tab one place (Brave/Chrome keys), from a
page or the browser UI. Mouse: pointer-based drag in the trusted strip
(src/ui/tab-drag.ts, new file, served through the void:// allowlist). The strip's DOM now
follows the state order, keeping focus on a moved tab control.

Run: python "tools\\patches\\tab_rearrange.py"
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patchlib import apply  # noqa: E402

TABS = 'src/main/tabs.ts'
SHARED = 'src/shared/browser.ts'
SHELL = 'src/main/browser-shell.ts'
PROTOCOL = 'src/main/ui-protocol.ts'
UI = 'src/ui/browser.ts'
CSS = 'src/ui/browser.css'

HUNKS = [
    # Main: the order is the Map's insertion order; rebuild it with the tab at its new place.
    (TABS,
     "  /** Resolve after destruction or Chromium has completed the user's Stay response. */\n",
     "  /**\n"
     "   * Rearrange (owner request 2026-12-07): tab `id` ends up at `index` in `all`. Nothing loads, gains focus or\n"
     "   * becomes active, and views keep their stacking. Saved tabs, Ctrl+1-9 and Ctrl+Tab follow this order.\n"
     "   */\n"
     "  move(id: number, index: number): boolean {\n"
     "    const order = [...this.tabs.keys()];\n"
     "    const from = order.indexOf(id);\n"
     "    if (from < 0) throw new Error('Tab does not belong to this window');\n"
     "    if (!Number.isSafeInteger(index) || index < 0 || index >= order.length) throw new Error('Tab position is out of range');\n"
     "    if (from === index) return false;\n"
     "    order.splice(from, 1); order.splice(index, 0, id);\n"
     "    const tabs = order.map((key) => this.tabs.get(key)!);\n"
     "    this.tabs.clear();\n"
     "    for (const tab of tabs) this.tabs.set(tab.id, tab);\n"
     "    this.options.onChange?.();\n"
     "    return true;\n"
     "  }\n\n"
     "  /** Resolve after destruction or Chromium has completed the user's Stay response. */\n"),

    # Shared: the command shape and its exact-payload parser.
    (SHARED,
     "  | { action: 'activate' | 'close'; id: number }\n",
     "  | { action: 'activate' | 'close'; id: number }\n"
     "  /** Rearrange: tab `id` goes to `index` (0 = first) in this window's order. */\n"
     "  | { action: 'move-tab'; id: number; index: number }\n"),
    (SHARED,
     "    case 'navigate':\n"
     "      if (keys === 'action,input'",
     "    case 'move-tab':\n"
     "      if (keys === 'action,id,index' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0\n"
     "        && Number.isSafeInteger(record['index']) && (record['index'] as number) >= 0)\n"
     "        return { action: 'move-tab', id: record['id'] as number, index: record['index'] as number };\n"
     "      break;\n"
     "    case 'navigate':\n"
     "      if (keys === 'action,input'"),

    # Shell: ownership and range are checked here (TabManager.move); panels stay as they are.
    (SHELL,
     "      case 'navigate':\n"
     "        if (!tab) break;\n",
     "      case 'move-tab':\n"
     "        // Owner request 2026-12-07. Only this window's tabs; the range check is in TabManager.move.\n"
     "        if (!this.tabs.has(command.id)) throw new Error('Tab does not belong to this window');\n"
     "        if (this.closing || this.window.isDestroyed()) break;\n"
     "        this.tabs.move(command.id, command.index); break;\n"
     "      case 'navigate':\n"
     "        if (!tab) break;\n"),
    (SHELL,
     "    else if (ctrl && (key === 'tab' || /^[1-9]$/.test(key))) {\n",
     "    // Owner request 2026-12-07: move the selected tab one place, as in Brave and Chrome. At an end it stays.\n"
     "    else if (ctrl && input.shift && (key === 'pageup' || key === 'pagedown') && this.tabs.active) {\n"
     "      const all = this.tabs.all;\n"
     "      const index = all.indexOf(this.tabs.active) + (key === 'pageup' ? -1 : 1);\n"
     "      if (index < 0 || index >= all.length) return true;\n"
     "      command = { action: 'move-tab', id: this.tabs.active.id, index };\n"
     "    }\n"
     "    else if (ctrl && (key === 'tab' || /^[1-9]$/.test(key))) {\n"),

    # Protocol: the new trusted UI module.
    (PROTOCOL,
     "  '/permissions.js': ['out/ui/src/ui/permissions.js', 'text/javascript'],\n",
     "  '/permissions.js': ['out/ui/src/ui/permissions.js', 'text/javascript'],\n"
     "  '/tab-drag.js': ['out/ui/src/ui/tab-drag.js', 'text/javascript'],\n"),

    # UI: drag support, state order in the strip, reveal a tab that moved.
    (UI,
     "import { PanelFocus, installTabKeys, positionShield } from './accessibility.js';\n",
     "import { PanelFocus, installTabKeys, positionShield } from './accessibility.js';\n"
     "import { TabDrag, arrangeTabs } from './tab-drag.js';\n"),
    (UI,
     "let revealedTab: number | null = null; let revealedCount = 0;\n",
     "let revealedTab: number | null = null; let revealedCount = 0; let revealedIndex = -1;\n"),
    (UI,
     "installTabKeys();\n",
     "installTabKeys();\n"
     "// Owner request 2026-12-07: drag a tab along the strip to move it; the main process decides the order.\n"
     "const tabDrag = new TabDrag(element('tabs'), {\n"
     "  move: (id, index) => command({ action: 'move-tab', id, index }),\n"
     "  refresh: () => { if (current) render(current); },\n"
     "});\n"),
    (UI,
     "    close.tabIndex = tab.id === state.activeId ? 0 : -1;\n"
     "  }\n"
     "  // BUG-093: a new or newly selected tab (and its close button) is scrolled into the strip.\n"
     "  const selected = strip.querySelector<HTMLElement>('.tab[aria-selected=true]');\n"
     "  if (selected && (state.activeId !== revealedTab || state.tabs.length !== revealedCount)) selected.scrollIntoView({ block: 'nearest', inline: 'nearest' });\n"
     "  revealedTab = state.activeId; revealedCount = state.tabs.length;\n",
     "    close.tabIndex = tab.id === state.activeId ? 0 : -1;\n"
     "  }\n"
     "  // The main process's order (rearranged tabs), with a dragged tab at its preview place.\n"
     "  arrangeTabs(strip, tabDrag.order(state.tabs.map((tab) => tab.id)));\n"
     "  tabDrag.follow();\n"
     "  // BUG-093: a new, newly selected or moved selected tab (and its close button) is scrolled into the strip.\n"
     "  // Not during a drag: the strip holds still under the pointer, and the reveal happens after the drop.\n"
     "  const selected = strip.querySelector<HTMLElement>('.tab[aria-selected=true]');\n"
     "  const selectedIndex = state.tabs.findIndex((tab) => tab.id === state.activeId);\n"
     "  if (!tabDrag.active) {\n"
     "    if (selected && (state.activeId !== revealedTab || state.tabs.length !== revealedCount || selectedIndex !== revealedIndex)) selected.scrollIntoView({ block: 'nearest', inline: 'nearest' });\n"
     "    revealedTab = state.activeId; revealedCount = state.tabs.length; revealedIndex = selectedIndex;\n"
     "  }\n"),

    # CSS: the dragged tab rides above its neighbours; the cursor says what is happening.
    (CSS,
     "/* Light theme (Appearance → Light",
     "/* Tab rearrangement: the dragged tab follows the pointer above its neighbours (no animation). */\n"
     ".tab.dragging{position:relative;z-index:1;box-shadow:0 4px 14px rgba(0,0,0,.45);outline:1px solid #3aa892}"
     "html.tab-dragging,html.tab-dragging *{cursor:grabbing!important}\n"
     "/* Light theme (Appearance → Light"),
]

if __name__ == '__main__':
    apply('tab_rearrange', HUNKS)
