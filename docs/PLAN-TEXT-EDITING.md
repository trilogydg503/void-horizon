# Text copy, cut and paste — first slice and remaining acceptance

Owner requested 2026-10-18. **First slice implemented; full source 764/764 and
fresh package 70/70 PASS, manual acceptance pending.** This follows BUG-087 before more office
formats or broad interface changes. Current commands and evidence are in the
[editing ledger](VERIFY-TEXT-EDITING-2026-10-18.md). The original scope/checks below
are retained; native Windows clipboard round trips are not inferred from test seams.

October 18 owner follow-up: "Copy and paste works!" with a LibreOffice Writer
screenshot confirms a scoped external-editor transfer. Other formats/directions
and detailed menu acceptance remain pending. BUG-090 follows up the toolbar labels
included in new-tab Select all; it is now verified closed with source 765/765,
package 71/71 and shared editing 10/10 PASS. Remaining physical/formats acceptance
stays open; [selection ledger](VERIFY-SELECTION-2026-10-18.md).

## Intended behavior

- Select ordinary page/document text and use **Ctrl+C** or right-click **Copy**.
- **Ctrl+X / Ctrl+V**, **Shift+Delete / Shift+Insert** and **Ctrl+A** behave normally
  in the address bar, Find, settings inputs, website textareas and contenteditable
  fields. Read-only selections permit Copy; Cut/Paste enable only where valid.
- Add a compact native right-click editing menu with Copy, Cut, Paste and Select
  all as appropriate. Support the keyboard context-menu key and Shift+F10.
  Preserve the selection and return focus to the intended field/frame.
- Evaluate **Ctrl+Shift+V / Paste as plain text** using the runtime's supported
  editing action. Do not rewrite rich-text clipboard data without an explicit
  plain-text action. First slice covers text; image/file clipboard support is separate.
- Act on the focused owned contents/frame, including cross-origin text fields.
  Opening a menu or switching between browser chrome and website views must not
  paste into a different tab, a stale frame or a background field.

## Implementation boundaries

First reproduce current shortcuts and mouse/keyboard context-menu behavior in a
disposable fixture. At the incoming baseline, `applyAppHardening` removes the application menu;
there was no app editing context-menu handler. Native Chromium editing may already
work in some focused fields. Record each actual gap, rather than claiming that
all text copying is absent or assigning a feature request a bug ID.

Review Electron's supported WebContents/native editing APIs and context-menu
edit flags against the pinned runtime. Route a deliberate UI action to its live
owned target; do not expose general clipboard IPC to websites. Keep browser input
shortcuts and normal web editing separate from the Share panel's page-link actions.

Native user-initiated text editing must not silently grant a website permission
to read the system clipboard through `navigator.clipboard`. Keep origin-scoped
permission defaults and private-window policy intact. Never inspect, persist,
log, upload or export clipboard contents. No clipboard polling or history.

## Acceptance checks

1. Use an injected/stubbed clipboard/edit-action seam in automated tests; never
   overwrite or print the owner's real clipboard. Cover multiline Unicode, emoji,
   RTL text, empty clipboard, text versus rich content and bounded large text.
2. Verify selection copying and Cut/Paste/Select all in browser inputs, ordinary
   page text, textarea/contenteditable, read-only/disabled fields, normal/private
   windows and cross-origin frames. Assert exact target/text and unchanged
   surrounding content; test undo/redo where the native action supports it.
3. Close/navigate/switch tabs while a menu is open; reject stale targets. Verify
   hostile page titles/selection strings cannot become menu commands or markup.
   A password/blocked edit action must respect Chromium's native edit flags.
4. Default-denied website clipboard reads remain denied before/after explicit
   native Copy/Paste; no new privileged page bridge appears. Private clipboard
   writes are explicit and the UI explains that the OS clipboard leaves the window.
5. Background user-started audio remains audible and advances; document identity,
   downloads, Shield and unsaved form state survive all editing/menu actions.
6. Run typecheck/lint/build, meaningful unit/native editing and accessibility
   checks, full source and a fresh labeled Windows package. Owner manual acceptance
   then checks real Windows clipboard round trips with an external editor, native
   right-click/keyboard menus and DPI/Narrator. Automated seams alone are not that pass.

Deliver a focused local implementation commit, current README controls, tracked
reproduced defects and a precise HANDOFF. Text editing acceptance remains incomplete
until the remaining checks pass. The first slice now has a native editing
controller, static context-menu policy and clipboard-safe source/ASAR fixtures;
PDF-plugin text, image/file clipboard and arbitrary custom-editor compatibility
remain unverified.
