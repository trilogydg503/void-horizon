# BUG-092 verification — page-owned editing shortcuts (2026-10-19)

Claude Code audit of Codex work since `cfc3d6e` (implementation commits `a111fe2`,
`b993430`, `be23e94`, `76251d0`, `b03a7a2`, `d1d5263` and their docs).

## Finding

BUG-089's controller (`src/main/text-editing.ts`) registered a `before-input-event`
handler that called `preventDefault()` for Ctrl+C/X/V/A/Z/Y, Ctrl+Shift+V/Z,
Ctrl+Insert, Shift+Insert and Shift+Delete, then dispatched the app's own native
edit. Electron documents that canceling `before-input-event` also stops the page's
`keydown`/`keyup`. Websites that own these keys (document editors' undo, code
editors' Select all, web terminals' Ctrl+C interrupt, spreadsheets) therefore never
saw them. Chromium already maps the same Windows keys to native editing commands
after the page has had its chance, which is how Chrome behaves.

## Fix

- `text-editing.ts` no longer hooks keyboard input; the owned context menu, private
  clipboard disclosure and stale-target refusal are unchanged.
- `text-edit-policy.ts` drops the now-unused shortcut table.
- Applied with `python "tools\patches\BUG-092_page_owned_edit_shortcuts.py"`
  (28 anchored hunks; replay reports 0 applied, 28 already present).

No IPC, permission, network hook, dependency, lockfile, schema or security-flag change.

## Evidence

| Command | Result |
| --- | --- |
| `node node_modules/electron/cli.js tools/bug092-page-edit-keys-probe.mjs` on incoming source | **RED**, exit 2: page saw 0/11 keydowns; app dispatched 11 edits. `test-results/bug092-page-keys-red.json` (rerun with settled focus, `bug092-red-recheck.log`) |
| Same probe after the fix | **GREEN**, exit 0: page saw 11/11 and canceled them; app dispatched 0; native typing, Select all, Undo, Redo and Ctrl+Shift+Z work once the page releases them. `bug092-page-keys-green.json` |
| `npm run test:text-editing` on incoming source with new checks | **RED**, exit 1, at the first native shortcut assertion (`bug092-suite-red.log`) |
| `npm run test:text-editing` after the fix | **PASS 11/11** (`bug092-text-editing.log`) |
| `node node_modules/electron/cli.js tools/text-editing-native-menu.mjs` | **PASS**: production menus show/close twice; Copy and Paste bind to native method spies; Ctrl+V dispatches nothing from the app (`bug092-native-menu.log`) |
| `npm run build`, `npm run typecheck`, `npm run lint` | **PASS** |
| `npm run test:unit` | **PASS 250/250** (shortcut-table test replaced by a no-keyboard-hook test) |
| `npm test` (approved, full) | **PASS 766/766**, exit 0: 250 unit + 516 native, including text editing 11/11, accessibility 85/85, blob popups 8/8, media 13/13, sockets 2/2 (0 endpoints), launcher 6/6. `bug092-full.log` |
| `node scripts/package-windows.mjs --build-label=page-shortcuts-2026-10-19` and the same with `--fixture` | **PASS** |
| `npm run test:packaged -- --build-label=page-shortcuts-2026-10-19` | **PASS 72/72**, exit 0; all 68 app modules + 12 assets byte-match; actual ASAR text-editing checks 11/11. `bug092-packaged.log` |

Packaging ran before the full suite; native suites ran serially and source was not
edited after packaging.

## Candidate

`release\page-shortcuts-2026-10-19\VOID HORIZON-win32-x64\VOID HORIZON.exe`
SHA-256 `A0012E72CB5435825E62D7371C6EED01CE7BB03C2B3C71209E6DF4F117DB0B2C`.
Keep the whole folder; `-fixture` is test-only. It replaces `selection-2026-10-18`
as the current automated candidate, which is retained.

Probe safety: the owner page cancels every clipboard-class key itself while focus is
on an empty read-only field (so even an uncanceled clipboard command would be
disabled), the app backend is a recorder and native clipboard methods throw. The
shared native suite keeps its clipboard-key guard for every other page and verifies
the owner page's canceling listener before sending keys. No OS clipboard access.

The first post-fix probe run reported only the two Shift combinations because keys
were sent before native focus settled; the probe now waits for focus. The pre-fix
RED was rerun with that wait and still saw 0/11. One intermediate suite failure was
a harness artifact: a Shift+F10 menu opened at a caret scrolled out of a 32 KiB
field; the check now resets the caret first.

## Not established

- At the BUG-092 commit, Chromium's native **Copy/Cut/Paste/Paste as plain text**
  defaults were not automated. **Superseded the same day:** with owner approval,
  `npm run test:clipboard` now exercises them against the real Windows clipboard
  (see [clipboard verification](VERIFY-CLIPBOARD-2026-10-19.md)). Human-driven
  external-editor acceptance on the packaged build is still **NOT RUN**.
- Real third-party web apps (Google Docs, VS Code for the web, web terminals) were not
  loaded; the fixture reproduces their keydown pattern on loopback only.
- Physical keyboard input, DPI and Narrator remain manual.
