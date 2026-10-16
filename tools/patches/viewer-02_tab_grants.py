"""Document viewer slice 1: bound which downloads may open a document view.

Like popups, a document view needs the user's intent: a recent page gesture, an
address-bar/restore navigation, or a gesture-admitted popup. Each grant opens at most one
view. A tab whose navigation became a download and shows nothing else may be reused.
"""
import sys
from patchlib import ROOT, apply

tabs = (ROOT / 'src/main/tabs.ts').read_text(encoding='utf-8')
if 'consumeViewerGrant(tab: Tab, firstUrl: string)' in tabs and 'isPdfViewerFrame,\n  isWebUrl,' in tabs:
    print('viewer tab grants: 0 changes, present and extended by viewer-08_pdf.py')
    sys.exit(0)

apply('viewer tab grants', [
    ('src/main/tabs.ts',
     "  isAllowedTopLevelNavigation,\n} from './navigation-policy';\n",
     "  isAllowedTopLevelNavigation,\n  isWebUrl,\n} from './navigation-policy';\n"),
    ('src/main/tabs.ts',
     "const USER_ACTIVATION_MS = 5000;\n",
     "const USER_ACTIVATION_MS = 5000;\n"
     "/** A generated export can take a while to start; each grant still opens one document view. */\n"
     "const VIEWER_GRANT_MS = 30000;\n"),
    ('src/main/tabs.ts',
     "/** True only for website tab contents created by a TabManager. */\n",
     "/** Nothing to keep: no committed page besides about:blank (a navigation that became a download). */\n"
     "export function isBlankTab(tab: Tab): boolean {\n"
     "  const url = tab.contents.getURL();\n"
     "  return tab.restore === undefined && (url === '' || url === 'about:blank') && tab.contents.navigationHistory.length() <= 1;\n"
     "}\n"
     "\n"
     "/** True only for website tab contents created by a TabManager. */\n"),
    ('src/main/tabs.ts',
     "  lastUserActivation: number;\n  restore: SavedTab | undefined;\n",
     "  lastUserActivation: number;\n"
     "  /** Address-bar/restore navigation or gesture-admitted popup: may open one document view. */\n"
     "  viewerGrant: number;\n"
     "  /** The URL that navigation requested; only a download starting there may use the grant. */\n"
     "  viewerGrantUrl: string;\n"
     "  restore: SavedTab | undefined;\n"),
    ('src/main/tabs.ts',
     "openerId, lastUserActivation: 0, restore: undefined,",
     "openerId, lastUserActivation: 0, viewerGrant: 0, viewerGrantUrl: '', restore: undefined,"),
    ('src/main/tabs.ts',
     "    if (!restoring) { tab.restore = undefined; tab.restorePending = false; }\n    await tab.contents.loadURL(url);\n",
     "    if (!restoring) { tab.restore = undefined; tab.restorePending = false; }\n"
     "    // Only a web address can turn into a download; about:blank (startup, new tab) grants nothing.\n"
     "    if (isWebUrl(url)) { tab.viewerGrant = Date.now(); tab.viewerGrantUrl = url; }\n"
     "    await tab.contents.loadURL(url);\n"),
    ('src/main/tabs.ts',
     "  activate(id: number, openSaved = true): void {\n",
     "  /**\n"
     "   * Spend one grant on a document view: a page gesture, or the navigation/popup grant when\n"
     "   * this download starts at the URL that navigation requested (`firstUrl`, its URL chain start).\n"
     "   */\n"
     "  consumeViewerGrant(tab: Tab, firstUrl: string): boolean {\n"
     "    const now = Date.now();\n"
     "    if (now - tab.lastUserActivation <= VIEWER_GRANT_MS) { tab.lastUserActivation = 0; return true; }\n"
     "    if (now - tab.viewerGrant <= VIEWER_GRANT_MS && tab.viewerGrantUrl === firstUrl) { tab.viewerGrant = 0; return true; }\n"
     "    return false;\n"
     "  }\n"
     "\n"
     "  activate(id: number, openSaved = true): void {\n"),
    ('src/main/tabs.ts',
     "    contents.on('did-navigate', () => { tab.restore = undefined; tab.restorePending = false; changed(); });\n",
     "    // A navigation/popup grant covers only that navigation becoming a download, not the page it commits.\n"
     "    contents.on('did-navigate', () => { tab.restore = undefined; tab.restorePending = false; tab.viewerGrant = 0; changed(); });\n"),
    ('src/main/tabs.ts',
     "        const tab = this.adopt(opener.profile, view, opener.id);\n",
     "        const tab = this.adopt(opener.profile, view, opener.id);\n"
     "        tab.viewerGrant = Date.now(); tab.viewerGrantUrl = details.url;\n"),
])
