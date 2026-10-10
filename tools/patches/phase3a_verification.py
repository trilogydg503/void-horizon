"""Record completed automated verification for Phase 3a."""
from patchlib import apply

apply('phase3a_verification', [
('README.md', 'unit tests **92/92**', 'unit tests **93/93**'),
('README.md', """**7/7**, restore checks **9/9** and production single-instance/restart checks **6/6**
pass (Codex Phase 2d, full `npm test`).""", """**7/7**, restore checks **9/9**, page-tools checks **8/8** and production
single-instance/restart checks **6/6** pass (Codex Phase 3a, full `npm test`).
Page-tools tests use fresh `%TEMP%\\void-horizon-page-tools-*` profiles and local
fixture requests, leaving only fixture files for inspection. They never touch owner
profiles/Downloads/clipboard. `test-results\\page-tools-minimum.png` is a UI-only
capture inspected at the minimum content size. Native matches include a cross-origin
frame; tests exercise query input, shortcuts, refocus, wrap/case/no-result/literal
text, stale events, per-tab ownership, dormant views, independent same-origin/popup/
private zoom, navigation, bounds, media/Shield continuity and listener disposal.
BUG-018/019 reproduced failing and now pass. Manual screen readers, Windows DPI/high
contrast, composed fullscreen rendering, real video/DRM and suspend/resume are NOT RUN."""),
('Bug Tracker.md', """## BUG-018 — Repeated Ctrl+F unexpectedly advances the current match

- **Severity:** Low
- **Status:** Fixed — awaiting verification""", """## BUG-018 — Repeated Ctrl+F unexpectedly advances the current match

- **Severity:** Low
- **Status:** Verified/Closed"""),
('Bug Tracker.md', '- **Verification:** Pending the new real-window regression and full suite.', '- **Verification:** Automated PASS: real Ctrl+F regression retains match 4 of 4; eight page-tools checks and full `npm test` pass (93 unit plus all existing suites).'),
('Bug Tracker.md', """## BUG-019 — Toolbar panel buttons overflow the minimum-width window

- **Severity:** Medium (controls become unreachable)
- **Status:** Fixed — awaiting verification""", """## BUG-019 — Toolbar panel buttons overflow the minimum-width window

- **Severity:** Medium (controls become unreachable)
- **Status:** Verified/Closed"""),
('Bug Tracker.md', '- **Verification:** Pending the minimum-width regression and full suite; manual DPI remains NOT RUN.', '- **Verification:** Automated PASS: all five toolbar panel buttons fit inside 640px; panel fits 640×400 and focus scrolls Reset into view. UI-only capture inspected; eight page-tools checks and full suite pass. Manual DPI remains NOT RUN.'),
('Bug Tracker.md', '| BUG-018 | Low | Fixed — awaiting verification | Repeated Ctrl+F advances the current match |\n| BUG-019 | Medium | Fixed — awaiting verification | Toolbar panel buttons overflow the minimum-width window |', ''),
])
