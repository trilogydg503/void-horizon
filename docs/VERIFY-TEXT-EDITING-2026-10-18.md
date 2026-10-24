# Text copy/cut/paste — BUG-089

October 23 verification correction (**BUG-100**): the clipboard-safe fixture now
simulates format availability as well as clipboard contents. It controls only the
native canPaste flag using native isEditable and its explicit fixture availability;
focus/frame/ownership, all other flags and read-only restrictions stay native.
The original unsimulated availability depended on the owner's unrelated environment
and twice failed the first Paste assertion. An unavailable-format negative control
and the existing positive/read-only cases pass, **12/12**. No production policy or
OS clipboard changes. Real OS formats remain covered only by the separate guarded
clipboard suite or owner acceptance; this seam does not establish them.

Incoming `main` / `17cee09`, Windows 11 Pro 10.0.26300 x64, Electron 44.9.0 /
Chromium 152.0.7977.167 / embedded Node 24.22.0. Implements the first slice of
the owner-requested [text editing plan](PLAN-TEXT-EDITING.md).

## Delivered controls and boundaries

- Native context menus for selected page text, text/Markdown documents, browser
  inputs and website fields, invoked by right-click or the native keyboard menu
  event (Shift+F10 / context-menu key). Static labels use Chromium's edit flags.
- Ctrl+C/X/V/A, Ctrl+Z/Y and Ctrl+Shift+Z; Ctrl+Shift+V explicitly uses Paste as
  plain text. Ctrl+Insert copies, Shift+Insert pastes and Shift+Delete cuts.
- Actions target the currently focused owned WebContents/frame. Queued menu
  commands recheck active tab, focus, live frame/root identity and URL; navigation,
  tab/focus changes, crashes, closed tabs and owner destruction invalidate them.
- Read-only/native-disabled edit flags stay disabled. Normal Paste uses the
  platform's native rich-content behavior; only explicit plain-text paste requests
  format matching. The app never reads, stores, polls, logs or exports clipboard
  contents itself. Native Copy/Cut/Paste access the OS clipboard only on action.
- Private context menus and the private indicator tooltip explain that the
  Windows clipboard is shared outside the window. Clipboard-read site permission
  policy remains unchanged. No new page bridge, IPC command, preload, request hook,
  cloud service or dependency is introduced. Native menus use runtime cursor
  positioning rather than assuming WebContents-local points are screen coordinates.

`text-edit-policy.ts` owns exact shortcut and menu-item policy; `text-editing.ts`
owns menu lifetime, target validation and supported native command dispatch.
BrowserShell attaches one controller to its trusted UI and every TabManager
adoption, including popups/documents. Destroyed contents detach their handlers.
Main-only constructor seams permit safe tests; no UI/website payload can select
a backend, edit command or clipboard value.

Reviewed primary runtime APIs:
[context-menu frame/edit flags](https://www.electronjs.org/docs/latest/api/web-contents#event-context-menu),
[native copy](https://www.electronjs.org/docs/latest/api/web-contents#contentscopy),
[plain-text paste](https://www.electronjs.org/docs/latest/api/web-contents#contentspasteandmatchstyle),
[native menu ownership/source](https://www.electronjs.org/docs/latest/api/menu#menupopupoptions).
Installed 44.9.0 typings match the APIs. A harmless native disabled-menu probe
confirms source contents/frame focus is retained on this Windows runtime.

## Exact evidence

| Command / ignored logs under `test-results/` | Result |
| --- | --- |
| `npm run typecheck` before source edits | PASS; `text-editing-baseline-typecheck.log` |
| `node node_modules/electron/cli.js tools/text-editing-baseline.mjs` before controller | RED behavior reproduced: no context-menu handler; native Ctrl+A works; all clipboard keys canceled before Chromium; `text-editing-baseline.{json,log}` |
| Same probe with `--native-menu-focus` before controller | PASS focus probe, disabled fixture menu only; `text-editing-menu-focus.log` |
| `npm run build`, `npm run typecheck`, `npm run lint` | PASS; `text-editing-{build,typecheck,lint}.log` |
| `node --test out/test/unit/text-edit-policy.test.js out/test/unit/text-editing.test.js` | PASS 5/5; `text-editing-unit.log` |
| `npm run test:text-editing` | PASS 9/9; `text-editing-native.log` |
| `npm test` | PASS 764/764 (250 unit + 514 native), exit 0; `text-editing-full.log` |
| `node scripts/package-windows.mjs --build-label=text-editing-2026-10-18` and same with `--fixture` | PASS; `text-editing-package-build.log`; frozen source matches the full run |
| `node node_modules/electron/cli.js tools/text-editing-native-menu.mjs` | PASS; actual production menu lifecycle and native method binding, clipboard methods replaced by spies; `text-editing-native-menu.{json,log}` |
| Fresh labeled `npm run test:packaged -- --build-label=text-editing-2026-10-18` | PASS 70/70, exit 0; `text-editing-packaged.log`, retained `text-editing-packaged-results.json` |
| Final `npm run lint` after the standalone production-menu probe was added | PASS; `text-editing-lint-final.log` |

Production candidate:
`release\text-editing-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
SHA-256: `FC4D4CC9A2BDAC91A86A3E883024900CEF40CF455E092F1EC62B8FD29A3EF8BE`.
All **68 compiled app modules + 12 curated assets** byte-match the tested source.
Fuses, notices, first-request protection, ASAR document conversion, private/media/
download behavior and production startup/cookies pass. Keep its entire folder;
`text-editing-2026-10-18-fixture` is test-only. Previous packages remain intact.
BUG-089's missing context menu is verified closed; nine older unresolved entries
and the original owner gates retain their scope. Next free bug ID is BUG-090.
Baseline checkpoint: `bf3ddcc`; implementation **`76251d0`**. Fixing hash is recorded
in this ensuing documentation/handoff commit; no production bytes changed afterward.

The safe baseline probe now also supplies a no-op clipboard backend, so replaying
it after implementation cannot accidentally invoke real native clipboard methods.
Its retained initial logs/JSON describe the incoming build, not a fresh replay.

Five unit checks cover exact shortcut/AltGr/modifier handling, native readonly
flags, explicit rich/plain dispatch, foreign/stale/inactive target rejection and
idempotent attachment/destruction. Nine native checks use actual input, real native
context flags and real Select all/Undo/Redo, with a shared **in-memory clipboard/edit
and menu seam**. They assert exact multiline Unicode/RTL/emoji text, empty and 32 KiB
values, readonly/plain selections, rich/plain action distinction, cross-origin
right-click and address-bar targets, stale navigation/tab close/window actions,
Markdown text, private disclosure/permission denial and advancing started audio.

Every fixture-created contents additionally cancels native clipboard keystrokes
and replaces Copy/Cut/Paste/Plain methods with throwing guards. The tests do not
read/write the owner's Windows clipboard. Source and packaged companion share the
same checks. Native commands and OS clipboard formats are not claimed verified by
the seam's emulated Copy/Cut/Paste round trips.

The separate production-menu probe uses the real default backend and real native
Menu objects. Both popups show/close, Copy and Ctrl+V reach the intended native
method spies, dismissed actions are refused, and owner destruction closes the
remaining menu. Physical menu selection and OS clipboard data remain untested.
The probe waits for completed fixture navigation and focus before sending input;
its initial early-input timeout was a harness timing issue.

The OOPIF context-menu control uses a native CDP right-click on that frame's target:
Electron's top-contents sendInputEvent routed the menu key to the parent widget.
The mismatched frame was correctly refused. The viewer fixture also initially
selected before its actual navigation finished; waiting for completed navigation
fixed that test. These are fixture issues, not additional product defects.

Existing source/gate/UI edits use two idempotent Python patches and replay unchanged.
Only disposable TEMP profiles/files and loopback sites are used. No owner profile,
files, clipboard, real mail/printer, active browser, OS trust/proxy/defaults or global
Git config is changed. Static packaging may overlap the serialized native source
suite; native source/package suites are not concurrent. No dependency changes,
fresh install, runtime audit or new benchmark in this slice.

## Manual acceptance still required

**Owner PASS, 2026-10-18:** "Copy and paste works!" The supplied
`Screenshot 2026-10-18 073901.png` shows selected VOID HORIZON new-tab text pasted
into LibreOffice Writer. This confirms an actual external-editor copy/paste path.
The screenshot was viewed in the conversation and left in its original Screenshots
folder; it was not copied into the repository. Exact executable/hash, shortcuts
used, reverse transfer, rich/plain formats and private mode were not established.
This scoped owner pass does not imply the remaining checks below passed. It also
exposes toolbar-label selection contamination, tracked separately as BUG-090.

Use the labeled production build with a disposable profile. Copy chosen harmless
text to/from an external Windows editor; check Ctrl+C/X/V, context menus, rich/plain
paste, readonly/password/native flags and focused cross-origin fields. Check native
menu selection/placement, keyboard context-menu key, DPI/Narrator and actual OS
formats; include private-window clipboard disclosure. Tests establish native menu
events/dispatch, not physical menu selection or external-editor round trips.

Direct PDF-plugin text copying, images/files and arbitrary website custom editor
compatibility remain unverified; this slice tests ordinary fields/page selections
and selectable Markdown. Original release/owner gates remain separate. No
daily-driver recommendation or fresh owner/manual acceptance is inferred.
