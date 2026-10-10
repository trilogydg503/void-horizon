"""Document the Phase 3a find/zoom milestone."""
from patchlib import apply

apply('phase3a_docs', [
('README.md', 'Status: Phase 2d development preview — recoverable normal tabs.', 'Status: Phase 3a development preview — find-in-page and per-tab zoom.'),
('README.md', '> Normal tabs return after restart, unloaded until you explicitly open one.', '> Normal tabs return after restart, unloaded until you explicitly open one.\n> Find / Zoom adds native text matches, next/previous and case sensitivity, plus\n> isolated 25–500% tab zoom without reloading pages or interrupting started audio.'),
('README.md', '- Downloads panel (toolbar button / Ctrl+J):', '- Find / Zoom panel (Ctrl+F): native page/frame matches, case sensitivity, next/previous,\n  clear and close; per-tab zoom persists across navigation for this run only.\n- Downloads panel (toolbar button / Ctrl+J):'),
('README.md', 'find/zoom and packaging.', 'media/fullscreen verification, accessibility/DPI, measured performance and packaging.'),
('README.md', '| `npm test` | Build + unit + spike + shell + downloads + Strict + preferences + updates + library + restore + instance |', '| `npm run test:page-tools` | Native find/frame counts, shortcuts, same-origin/popup/private zoom isolation, media continuity, cleanup and minimum-window controls, after a build |\n| `npm test` | Build + unit + spike + shell + downloads + Strict + preferences + updates + library + restore + page tools + instance |'),
('README.md', '| Escape | In the address bar,', '| Ctrl+F | Open Find / Zoom and focus/select the query |\n| F3 / Ctrl+G, Shift+F3 / Ctrl+Shift+G | Next / previous match; reopen the remembered query |\n| Ctrl+plus (or Ctrl+=) / Ctrl+minus / Ctrl+0 | Zoom in / out / reset the active page |\n| Escape | Close Find / Zoom and clear highlights; in the address bar,'),
('README.md', '## Profile location', """## Find and zoom

Use **Find / Zoom** in the toolbar or **Ctrl+F**. Type up to 512 characters to search
the active loaded page using Chromium's native find. **Match case**, **Next** and
**Previous** operate on actual matches, including searchable cross-origin frames in
the fixture. **Enter / Shift+Enter** in the query field selects the next/previous match.
The panel shows the current ordinal and total, or No matches. Native search may not
find text drawn into images/canvas, media or a page's custom document viewer.

Clearing the query or closing the panel clears selection without clicking/activating
page content. Escape returns focus to the page. Each tab remembers its query in memory;
tab switches close the panel and clear highlights, and real navigation clears the query.
F3 resumes a remembered query. Repeated Ctrl+F retains the current match. Queries are
never sent to a search engine or saved to the profile, in normal or private sessions.
Tools are disabled on new and dormant saved tabs; opening the panel never loads them.

Zoom uses bounded steps from **25% to 500%**, independently for each tab. It persists
across navigation within that tab; a new tab/popup starts at 100%. Browser controls
stay at 100%. Zoom is not saved on restart. Neither search nor zoom reloads the page.
The panel scrolls at the 640×400 minimum content size, and toolbar labels shorten
below 800px while all panel buttons stay reachable; hover Shield for its full state.
Manual Windows DPI, screen-reader and high-contrast checks remain outstanding.

## Profile location"""),
('docs/ARCHITECTURE.md', 'Phase 2d dormant normal-session restore implemented', 'Phase 3a native find and per-tab zoom implemented'),
('docs/ARCHITECTURE.md', '## Phase 2d dormant normal-session restore (Codex)', """## Phase 3a native page tools (Codex)

`page-tools.ts` owns bounded in-memory per-tab find state and native event listeners.
The trusted panel sends exact payloads: a positive tab ID, query ≤512 characters and
case option, next direction, or a fixed zoom action. Main requires the active owned
tab; the existing sender/main-frame checks apply. Dormant/fresh views remain unloaded.
There is no remote preload, page script injection or downloaded search code.

Chromium's `found-in-page` supplies real match ordinals/counts. Only the latest request
ID can update state; cancelled or superseded events are ignored. Initial calls use
`findNext: true`, subsequent matches `false`, per the
[Electron WebContents API](https://www.electronjs.org/docs/latest/api/web-contents).
Close/switch/clear uses `stopFindInPage('clearSelection')`, never activateSelection.
Real main-frame navigation and renderer crash reset queries; fragment navigation does
not. A bounded query survives panel close/tab switching in memory only. Closing tabs
and shells disposes listeners and drops state; nothing is written to normal/private
profiles or sent to search providers.

Website preferences use Electron 44's `zoomMode: 'isolated'` from creation, including
popup views, avoiding the default per-origin zoom shared by tabs. Native factors are
read back, stepped/clamped to 25–500% and reset to 100%. The mode keeps zoom across
navigation, but no app zoom persistence is implemented. New tabs/popup/private views
start at 100%; the trusted UI stays at 100%. Ctrl+F/F3/Shift+F3/Ctrl+G and standard zoom
shortcuts route through the shell from UI and website contents. All operations preserve
the live document and playing media. The panel raises the transparent trusted view,
uses text/value properties for hostile text, retains readable focus outlines and scrolls
at minimum size. Compact labels keep all toolbar panel controls reachable.

Verification: one exact/bounded IPC unit test and eight real Electron checks cover
native frame-inclusive matches, case/no-result/literal queries, wrapping, input events,
refocus/escape, late events, tab ownership, dormant views, same-origin/popup/private
zoom, bounds/navigation, Shield/media continuity and twelve create/close cycles.
BUG-018 (refocus advances match) and BUG-019 (minimum-width overflow) reproduced red
and now pass. A UI-only minimum-window screenshot was inspected, not used as proof of
composed native rendering. Native document viewers/canvas, full screen, DPI, screen
readers, high contrast, real video/DRM and suspend/resume remain unverified.

## Phase 2d dormant normal-session restore (Codex)"""),
])
