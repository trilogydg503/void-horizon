# Bookmark inline completion — October 25, 2026

Implementation: `a58c0dd`, branch `main`. Windows 11 x64; Node 24.19.0, npm
11.17.0, Electron 44.9.3. Version remains 0.1.0. This is a separate local preview;
the published share, installed copies and signing key are unchanged.

## Owner controls

Close existing VOID HORIZON windows, then launch the complete preview folder:

```powershell
& "C:\Void Horizon\release\autocomplete-2026-10-25\VOID HORIZON-win32-x64\VOID HORIZON.exe"
```

The Desktop, Start-menu and pinned taskbar shortcuts all open the installed 0.1.0
(`%LOCALAPPDATA%\Programs\VOID HORIZON\current`), which predates this feature and has
no completion. Its `app.asar` lacks the `horizon:complete-address` channel; the preview's
contains it. If the installed copy is still open, launching the preview only forwards
to it (same profile lock), so the old code keeps running.

The preview uses the normal app-data profile and its saved bookmarks when launched
without an explicit test profile. Keep the whole package folder together. An older
running copy would receive the launch through the per-profile lock and keep its
older code. The agent's verification uses disposable profiles throughout.

With `https://www.youtube.com/` saved as a bookmark, press Ctrl+L and type `you`.
The field shows `youtube.com`, with `tube.com` selected. Enter or Go submits the
saved URL. Right Arrow, End or Tab accepts the suffix; Tab continues normal focus
traversal. Typing replaces the selected suffix; Backspace/Delete removes it.
Escape dismisses a selected prediction, then the next Escape cancels the edit.

Bare prefixes can omit the scheme and `www.`; explicit scheme prefixes match the
saved full URL. Matching uses URL prefixes, with case-insensitive scheme/host and
case-sensitive paths. HTTPS, then shorter saved URLs win deterministic ties. The
saved path, port, query and fragment survive submission; no unsaved root URL is
invented. Paste, undo events, edits in the middle and IME composition do not request
predictions. Private windows do not receive saved bookmarks. Typed text stays local
until submission. History and bookmark titles do not participate.

## Verification

| Gate | Result |
| --- | --- |
| Baseline typecheck/build, units, shell, library | PASS; 277 units, 29 shell, 9 library |
| Baseline plain `npm run lint` | FAIL: four errors in generated evidence helpers, BUG-106 |
| Final `npm run typecheck`, `npm run lint`, `npm run build` | PASS; BUG-106 verified closed |
| `node --test out/test/unit/bookmark-completion.test.js` | 5/5 PASS |
| `npm run test:autocomplete` | 9/9 PASS, including cleanup |
| `npm test` with `VOID_HORIZON_SKIP_CLIPBOARD=1` | FAIL at final installer suite, BUG-107; all preceding gates PASS (282 units + 551 other checks); installer passes five authentication controls before the first positive install fails |
| `npm run test:install` targeted repeat | Same BUG-107 failure; preserved separately in `autocomplete-install-repeat.log` |
| Production + fixture packaging, label `autocomplete-2026-10-25` | PASS |
| `npm run test:packaged -- --build-label=autocomplete-2026-10-25` | 75/75 PASS, exit 0; 77 compiled app modules + 13 curated assets byte-match source, including the new ASAR autocomplete check |
| Both patch scripts rerun; `git diff --check` | PASS, zero changes on rerun |
| Physical keyboard/IME/Narrator and ordinary-profile preview acceptance | NOT RUN by agent |
| Real signed higher-version upgrade/restart/rollback | NOT RUN this session |

Native autocomplete checks exercise actual character/key input, selected suffix,
overtyping/delete/Escape, Right/Tab acceptance, tab draft and canonical-destination
retention, and local fixture navigation through the existing Shield/cosmetic path.
They verify no request during typing, unchanged bookmark bytes, independently
visible actual URL, and advancing audible media. They cover old bookmarks beyond
200 entries, add/remove visibility, payload bounds, actual website IPC refusal and
private lookup isolation. Paste/undo/composition use DOM events with those input
types; this is not a physical IME or OS clipboard certification. Deferred lookup
replies run against a real DOM controller to exercise stale edit/reset/blur/caret
races. Matching units include a 5000-bookmark fixture and hostile URLs.

`test-results/autocomplete-inline.png` was inspected: readable selected suffix and
focus ring. It is a UI-view capture, not a native window composition proof.
Logs/reports remain ignored under `test-results/`. Fixtures use
`%TEMP%\void-horizon-autocomplete-*`, the standard suite-specific disposable
folders, and packaged fixture directories. No owner profile, sign-in, clipboard,
download, shortcut, installation or share contents are changed.

Production EXE SHA-256:
`2faf59f91baa7886ecba68692fe327b1557fa0a9209ecc8e50c42ea0ba0b3c65`.
Package build log: `test-results/autocomplete-package-build.log`.
Package gate log: `test-results/autocomplete-packaged.log`.
Full source log: `test-results/autocomplete-full-source.log`.

The full command exits 1 and is not a green source gate. Its final installer child
cannot resolve the standard `Get-FileHash` command in `Get-Sha256`; the targeted
repeat reproduces it. A fresh standalone Windows PowerShell process can resolve
that command, so its absence in the install context still needs diagnosis. The
installer source was unchanged by this feature. BUG-107 records the evidence and
next regression; no hashing/authentication check was weakened to obtain a pass.

## Implementation and release scope

The new `horizon:complete-address` handler shares registered-owner and exact trusted
main-frame checks with commands. It accepts a bounded string and returns one match,
with no state publish, navigation, network or disk write. The renderer's added module
is explicitly allowlisted. Per-edit generations, text, selection and focus checks
refuse stale replies. No profile schema, dependency, isolation flag, CSP, permission
policy, request listener or media lifecycle changes were needed.

BUG-106 excludes generated `test-results/**` from ESLint, preserving the existing
helpers and retaining lint coverage for maintained source/scripts/tests. Its initial
failure was already noted in the incoming handoff. Patch scripts are
`tools/patches/bookmark_autocomplete.py` and
`tools/patches/BUG-106_ignore_generated_evidence.py`.

DOM API references reviewed: [setSelectionRange](https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/setSelectionRange),
[inputType](https://developer.mozilla.org/en-US/docs/Web/API/InputEvent/inputType),
[compositionend](https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionend_event).
Native fixtures establish behavior in this pinned runtime.

The release gates include BUG-107 installer diagnosis, BUG-021 upstream disposition, BUG-065
investigation, recorded Electron 45 migration timing, real signed version upgrade/
restart/rollback, and candidate-specific owner acceptance. This feature preview
must not overwrite published 0.1.0. Include it in a later higher-version release
after those gates; no publication or installation was requested/performed here.
