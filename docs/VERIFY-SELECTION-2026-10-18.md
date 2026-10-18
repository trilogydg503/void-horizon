# Browser selection polish — BUG-090

Incoming `main` / `45dfe00`, owner-evidence checkpoint `f097aa9`. Windows 11 x64;
Electron 44.9.0 / Chromium 152.0.7977.167 / embedded Node 24.22.0.

## Owner evidence and reproduced defect

The owner reported "Copy and paste works!" on October 18. Their supplied
`Screenshot 2026-10-18 073901.png` shows selected VOID HORIZON new-tab text pasted
into LibreOffice Writer. This is a scoped external-editor copy/paste PASS, without
assuming the executable/hash, shortcuts used, reverse transfer, rich/plain formats
or private-window behavior. The attachment was viewed in the conversation, left
in its original Screenshots folder and not copied into the repository.

The screenshot also shows browser controls included in the copied text: brand,
tab titles/close glyphs, navigation buttons and search label. The safe native probe
reproduces it with Ctrl+A on a fresh new tab. This is BUG-090, separate from the
working clipboard transfer. It has no effect on arbitrary website or document
selection because those contents are separate from the trusted UI.

## Change

`src/ui/browser.css` applies `user-select: none` to trusted header/fullscreen
controls, buttons and selects. Inputs, textareas and contenteditable fields retain
native text selection. Welcome text, panel information and remote website/document
styles remain selectable. The address bar is the editable/copyable route to the
current URL. Focus, accessible labels, keyboard activation and layout are unchanged.
No clipboard implementation, permissions, IPC, network hooks, dependency or profile
schema changes. No downloaded stylesheet or page injection is introduced.

The shared native editing check selects actual welcome text via native Ctrl+A,
asserts toolbar labels/URL are absent, and routes Copy through the existing safe
in-memory seam. It then verifies native address Select all plus Copy/Cut/Paste
through the same seam. Existing website/OOPIF/Markdown/private/audio checks remain.
The first address fixture attempt omitted an input event after setting its value;
normal state publication reset that synthetic draft. Sending the event produced by
real typing fixes the fixture. This is not a second product defect.

## Exact evidence

Logs are ignored local files under `test-results/`.

| Command | Result |
| --- | --- |
| `npm run typecheck` before edits | PASS; `selection-baseline-typecheck.log` |
| `node node_modules/electron/cli.js tools/selection-scope-probe.mjs --probe-style` | PASS reproducer/control; `selection-style-probe.{json,log}`; native Select all includes control text before temporary style |
| `npm run build` with new regression, before product fix | PASS; `selection-red-build.log` |
| `npm run test:text-editing` before product fix | RED at excluded toolbar-label assertion; `selection-red.log` |
| `npm run build` after fix | PASS; `selection-build.log` |
| `npm run test:text-editing` after fix | PASS 10/10; `selection-native.log` |
| Final `npm run typecheck`, `npm run lint` | PASS; `selection-{typecheck,lint}.log` |
| `npm test` | PASS 765/765 (250 unit + 515 native), exit 0; `selection-full.log` |
| `node scripts/package-windows.mjs --build-label=selection-2026-10-18` and same with `--fixture` | PASS; `selection-package-build.log` |
| `npm run test:packaged -- --build-label=selection-2026-10-18` | PASS 71/71, exit 0; `selection-packaged.log`, retained `selection-packaged-results.json` |

The two exact-anchor Python patches under `tools/patches/BUG-090_*` preserve
newlines, validate anchors and use atomic writes; both were applied and replayed
unchanged. The regression patch also updates the ASAR expected native count by one.

Production: `release\selection-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
SHA-256: `95340FA06B6D96D9E29A08213C03E488E8AC40E0B59B8BCDDDB2D5FE3EF162AB`.
Keep the whole folder; the `selection-2026-10-18-fixture` companion is test-only.
Previous packages remain intact. All **68 app modules + 12 assets** byte-match;
runtime/fuses/notices, first-request protection, native ASAR editing 10/10,
document conversion, downloads, private storage, media and production
startup/cache/cookie controls pass. Source accessibility is 85/85 PASS. No later
production/test changes after this frozen source run and package staging.
BUG-090 is verified closed; implementation **`b03a7a2`**, baseline checkpoint
`f097aa9`. This fixing record is included in the ensuing docs/handoff commit;
production bytes remain unchanged.

## Safety and remaining acceptance

The probe and source/ASAR tests use TEMP profiles and loopback sites. All native
clipboard methods are blocked and clipboard shortcuts canceled as a failsafe;
Copy/Cut/Paste use the main-only seam. Only native Select all/Undo/Redo operate
directly. No clipboard data was read/written by the agent or tests. Owner apps,
profiles, documents, active media, mail/printer and OS trust/proxy/defaults remain
untouched. Production/fixture packages preserve prior folders. Static packaging
may overlap source tests; GUI/native suites are serialized.

Original clipboard-format, physical mouse/menu and detailed Windows acceptance
gates remain. The owner pass above is not retroactively applied to this new build.
Nine older unresolved bugs retain their documented gates; next free ID BUG-091.
No daily-driver recommendation, clean install, online dependency audit, benchmark
or whole-candidate owner acceptance is claimed in this slice.
