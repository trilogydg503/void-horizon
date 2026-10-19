# Real Windows clipboard suite — verification (2026-10-19)

The owner approved automated tests that use the real Windows clipboard ("Add in the
test suite to do the clipboard test. My approval"). This closes the gap left by
BUG-092, whose native Copy/Cut/Paste defaults had been kept away from the clipboard.

## Safety design

- `test/clipboard/guard.ts` reads every clipboard format **before any write**, using
  Electron 44's asynchronous API with deadlines. `test/clipboard/plan.ts` keeps
  standard MIME types and drops only Windows/OLE bookkeeping formats. Copied files,
  application-private formats or multiple items make the suite **refuse to run**
  with nothing written.
- Each copy check first writes a sentinel, so a stale clipboard cannot pass.
- The backup is restored in `finally`, even after a failed check, then re-read:
  text types must match exactly; images must decode to identical size and bitmap
  (Chromium re-encodes PNG bytes, so byte size differs but pixels match).
- Logs and `test-results/clipboard-results.json` record format names and sizes only,
  never clipboard contents. Disposable TEMP profile and loopback fixtures only.
- `$env:VOID_HORIZON_SKIP_CLIPBOARD = "1"` skips the suite and reports NOT RUN.
- Limits: a hard kill mid-run leaves test text on the clipboard (Win+V history keeps
  the earlier item if enabled); test strings may appear in Win+V history; copying
  something yourself during the ~20-second suite would be overwritten by the restore.

## Checks (`npm run test:clipboard`, also part of `npm test`)

1. Ctrl+C writes exact multiline Unicode; a separate PowerShell process (`Get-Clipboard`) reads it back.
2. Text set by a separate PowerShell process (`Set-Clipboard`) pastes into a website field with Ctrl+V.
3. Ctrl+X, Shift+Insert, Ctrl+Insert and Shift+Delete cut, paste and copy.
4. Ctrl+V keeps rich HTML; Ctrl+Shift+V pastes the same clipboard as plain text.
5. Copying formatted page text offers both HTML and plain text to other apps.
6. Context-menu Copy and Paste as plain text through production edit commands.
7. A website's own `copy` handler still decides the copied text, as in Chrome.
8. A focused cross-origin frame copies, and its text pastes into the top page.
9. The address bar copies and pastes.
10. Private-window copies use the shared Windows clipboard (as disclosed); the site's
    `navigator.clipboard.readText()` is still refused.
11. Started audio keeps advancing throughout.
12. The backup is restored and verified.

The cross-origin frame's Ctrl+C goes through the DevTools protocol to that frame's own
target, because Electron's `sendInputEvent` always reaches the top widget; real
keyboard input is routed to the focused frame by Chromium.

## Results

| Command | Result |
| --- | --- |
| `npm run build`, `npm run typecheck`, `npm run lint` | **PASS** |
| `npm run test:unit` | **PASS 252/252** (two new `clipboard-plan` refusal/keep tests) |
| `npm run test:clipboard` | **PASS 12/12**; backup `image/png`, restored with identical pixels (`clipboard-run3.log`) |
| `$env:VOID_HORIZON_SKIP_CLIPBOARD = "1"; npm run test:clipboard` | NOT RUN reported, exit 0, clipboard untouched (`clipboard-skip.log`) |
| `npm test` (full) | **PASS 780/780**, exit 0: 252 unit + 528 native, clipboard 12/12 inside it (`clipboard-full.log`) |

Two earlier runs failed on harness defects, not product defects: a repeated top-level
`const` in fixture scripts (now block-scoped) and the cross-origin key routing above.
Both runs still restored the clipboard. The first restore check only confirmed the
image format was present; it now compares decoded pixels.

No product source changed: the `page-shortcuts-2026-10-19` package and its 72/72 gate
remain current. The packaged gate does not run the real-clipboard suite. Human
external-editor acceptance on the packaged build remains **NOT RUN**.
