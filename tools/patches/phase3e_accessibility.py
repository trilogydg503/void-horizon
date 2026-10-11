"""Phase 3e anchored UI accessibility changes against b5bbbfa. See patchlib.py."""
from patchlib import apply

HUNKS = [
    ('src/ui/browser.ts', "type BrowserCommand = import('../shared/browser').BrowserCommand;",
     "import { PanelFocus, installTabKeys, positionShield } from './accessibility.js';\n\ntype BrowserCommand = import('../shared/browser').BrowserCommand;"),
    ('src/ui/browser.ts', "const drafts = new Map<number, string>();",
     "const drafts = new Map<number, string>();\nconst panelFocus = new PanelFocus(() => { void command({ action: 'shield-panel', open: false }); });\ninstallTabKeys();"),
    ('src/ui/browser.ts', '  current = state;\n  document.documentElement',
     "  const before = panelFocus.capture();\n  const tabChanged = current !== undefined && current.activeId !== state.activeId;\n  current = state;\n  document.documentElement"),
    ('src/ui/browser.ts', "item.setAttribute('role', 'tab');", "item.setAttribute('role', 'presentation');"),
    ('src/ui/browser.ts', "    button.title = tab.url;",
     "    button.title = tab.url;\n    button.setAttribute('role', 'tab');\n    button.setAttribute('aria-selected', String(tab.id === state.activeId));\n    button.tabIndex = document.activeElement === button || tab.id === state.activeId && !strip.querySelector('[role=tab]:focus') ? 0 : -1;\n    const close = item.lastElementChild as HTMLButtonElement;\n    close.setAttribute('aria-label', `Close tab: ${label}`);\n    close.tabIndex = tab.id === state.activeId ? 0 : -1;"),
    ('src/ui/browser.ts', '  renderPageTools(state);\n  for (const id of drafts.keys())',
     "  renderPageTools(state);\n  const panel = state.panelOpen ? 'shield' : state.downloadsPanelOpen ? 'downloads' : state.bookmarksPanelOpen ? 'bookmarks' : state.historyPanelOpen ? 'history' : state.pageToolsPanelOpen ? 'page-tools' : undefined;\n  const initial = panel === 'shield' ? 'shield-close' : panel === 'history' ? 'history-search' : panel === 'page-tools' && state.pageTools.available ? 'page-find' : panel ? `${panel}-close` : undefined;\n  panelFocus.update(panel, initial, before, tabChanged || state.fullscreen.pageId !== null);\n  if (!panel && before.inTabs && before.element && !before.element.isConnected) strip.querySelector<HTMLButtonElement>('[role=tab][aria-selected=true]')?.focus();\n  for (const id of drafts.keys())"),
    ('src/ui/browser.ts', r'''  if (opening) {
    const rect = label.getBoundingClientRect();
    panel.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - panel.offsetWidth - 8))}px`;
    (toggle.hidden ? panel : toggle).focus();
  }''', '  if (opening) positionShield();'),
    ('src/ui/browser.ts', "  if (opening) element('downloads-close').focus();", ''),
    ('src/ui/browser.ts', '  const opening = panel.hidden && state.downloadsPanelOpen;\n', ''),
    ('src/ui/browser.ts', '  const openingBookmarks = bookmarks.hidden && state.bookmarksPanelOpen;\n', ''),
    ('src/ui/browser.ts', "  if (openingBookmarks) element('bookmarks-close').focus();", ''),
    ('src/ui/browser.ts', '  const openingHistory = history.hidden && state.historyPanelOpen;\n', ''),
    ('src/ui/browser.ts', '  if (openingHistory) search.focus();', ''),
    ('src/ui/browser.ts', '  const opening = panel.hidden && state.pageToolsPanelOpen;\n', ''),
    ('src/ui/browser.ts', "  if (opening) (tools.available ? field : element('page-tools-close')).focus();", ''),
    ('src/ui/browser.ts', "element('downloads-close').addEventListener('click', () => { void command({ action: 'downloads-panel', open: false }); });",
     "element('downloads-close').addEventListener('click', () => { void command({ action: 'downloads-panel', open: false }); });\nelement('shield-close').addEventListener('click', () => { void command({ action: 'shield-panel', open: false }); });"),
    ('src/main/browser-shell.ts', r'''        if (!command.open) {
          if (this.pageTools.available(tab)) tab.contents.focus(); else this.focusAddress();
        }
''', ''),
    ('src/main/browser-shell.ts', "    if (ctrl && key === 'l' || input.alt && key === 'd') { this.focusAddress(); return true; }",
     "    if (key === 'f6' && !input.control && !input.alt && !input.meta || ctrl && key === 'l' || input.alt && key === 'd') { this.setPanel(false); this.publish(); this.focusAddress(); return true; }"),
    ('src/main/ui-protocol.ts', "  '/browser.js': ['out/ui/src/ui/browser.js', 'text/javascript'],",
     "  '/browser.js': ['out/ui/src/ui/browser.js', 'text/javascript'],\n  '/accessibility.js': ['out/ui/src/ui/accessibility.js', 'text/javascript'],"),
    ('src/ui/index.html', '    <h2 id="panel-title">Horizon Shield</h2>',
     '    <div class="panel-row"><h2 id="panel-title">Horizon Shield</h2><button id="shield-close" type="button" aria-label="Close Horizon Shield">×</button></div>'),
    ('src/ui/index.html', 'aria-labelledby="page-tools-title" hidden>', 'aria-labelledby="page-tools-title" tabindex="-1" hidden>'),
    ('src/ui/index.html', '<link rel="stylesheet" href="browser.css">', '<link rel="stylesheet" href="browser.css"><link rel="stylesheet" href="accessibility.css">'),
    ('src/main/ui-protocol.ts', "  '/browser.css': ['src/ui/browser.css', 'text/css'],",
     "  '/browser.css': ['src/ui/browser.css', 'text/css'],\n  '/accessibility.css': ['src/ui/accessibility.css', 'text/css'],"),
    ('package.json', '    "test:save-as": "electron out/test/save-as/run.js",',
     '    "test:save-as": "electron out/test/save-as/run.js",\n    "test:accessibility": "node scripts/test-accessibility.mjs",'),
    ('package.json', 'npm run test:save-as && npm run test:instance', 'npm run test:save-as && npm run test:accessibility && npm run test:instance'),
]

if __name__ == '__main__':
    apply('phase3e_accessibility', HUNKS)
