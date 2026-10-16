# Planned slice — In-browser document viewer

Status: **Parts 1–4 implemented 2026-10-15** (backbone, plain text, "Can't preview",
PDF via Chromium's built-in viewer, Markdown, DOCX; see `docs/ARCHITECTURE.md`).
Owner confirmed PDF viewing and printing on 2026-10-15. The BUG-076 original-byte
embedded-save follow-up (`ad332a6`) passes native fixtures 22/22, full source 729/729
and fresh Windows package 52/52, exit 0; BUG-076 is closed. XLSX/PPTX rendering remains open.
See [source audit](AUDIT-2026-10-15.md). Earlier packaged builds still have the embedded gap.
Recorded 2026-10-15 from the owner's brief.
Nothing in this file is verified capability. Items marked *verify* are open
questions for the slice's spike; record real results in `docs/ARCHITECTURE.md`.

Historical pre-implementation behavior (2026-10-15, `aa2f2be`): website views did not set
`webPreferences.plugins`, so PDFs and other documents go through the normal
download path. That snapshot had no viewer, viewer cache or document conversion code;
the PDF spike later established that inline PDFs used Chromium's component instead.
Current implementation/evidence is in ARCHITECTURE and the audit, not this original plan.

## Owner decisions (2026-10-15)

- Viewable documents **open in the viewer by default**; downloading is an option
  (the viewer toolbar's **Download**, which follows "Ask where to save each file").
- Build order: Electron 44.7.2 upgrade first (done, `4d4c2fd`), then the viewer
  sub-slices below, then page sharing.

## Owner requirements

### Formats

- **PDF:** prefer Chromium's built-in PDF viewer (PDFium, sandboxed). Check what it
  needs on the pinned Electron version. Allow only that internal viewer extension,
  not arbitrary `chrome-extension://` URLs, and make sure Shield's single
  `webRequest` pipeline passes its internal requests. If it cannot be enabled
  safely, fall back to pdf.js (Apache-2.0) in an internal viewer page and document why.
- **DOCX:** read-only render. Candidates: mammoth.js or docx-preview; verify
  maintenance and licenses. Convert outside the UI thread (worker or utility process)
  with size and decompression caps (zip bombs). Sanitize the output with DOMPurify.
- **Markdown:** markdown-it or marked with raw HTML off, sanitized. Normal links
  navigate normally; `javascript:` and other non-web links are dropped. Include a
  **View source** toggle.
- **Plain text** (`.txt .log .json .csv .xml`): readable monospace text view,
  pretty-printed JSON, never executed.
- **XLSX / PPTX / others:** a clean "Can't preview this file" page with Download.
  These stay listed under Planned in `README.md`.

### Viewer architecture

- **Fetch once:** the download lands in a viewer cache inside app data and the view
  renders from that file. Never re-request the URL (breaks one-time links, POST
  results and logins). Clear the cache on exit; private-window files are deleted
  when the last private window closes.
- Rendered documents are **untrusted content**: sandboxed view, no IPC, no Node,
  strict CSP (no scripts). Remote images in DOCX/Markdown are blocked by default
  behind a **Load images** button that still goes through Shield.
- The viewer toolbar (Save, Print, Open with system app, zoom) belongs to the
  trusted UI. **Save** copies to Downloads and must keep Windows'
  downloaded-from-the-internet marker (`Zone.Identifier`). Verify with:

  ```powershell
  Get-Item -LiteralPath "<saved file>" -Stream Zone.Identifier
  ```

- **Open with system app** needs an explicit click. Never auto-open.

### Rules

NO HEREDOC; patch existing files with the PY script method. **Audio is King:**
opening, viewing or closing a document never touches playback in other tabs. No
telemetry, nothing uploaded, no online converters. Single `webRequest` owner:
viewers must not register their own listeners.

## Engineering notes from the 2026-10-15 catch-up (to verify, not facts)

- **Existing policy that will interact with PDF:** `isAllowedSubframeNavigation`
  (`src/main/navigation-policy.ts`) permits only http(s)/about/data/blob subframes,
  so the built-in viewer's extension frame would currently be refused. The change
  must allow exactly the internal PDF extension origin, in PDF-viewer context only,
  with a unit test that other `chrome-extension://` IDs and page-initiated
  navigations to the viewer origin stay blocked. *Verify* the extension ID and frame
  shape on the pinned Electron rather than copying it from memory.
- *Verify* whether `plugins: true` on website views is the only switch the pinned
  Electron needs, what else it enables, and whether the viewer's resource/stream
  requests appear in the pipeline (`src/main/shield/pipeline.ts`) and with which
  `webContentsId`. `hardening.ts` denies window-open on every created contents;
  confirm the viewer's internal contents still work and stay isolated.
- *Verify* fetch-once for PDF: an inline top-level PDF navigation streams the
  original response; rendering a cached file instead needs a bounded internal
  protocol (the policy refuses `file:`). Determine whether the built-in viewer
  handles a PDF served from that protocol; if not, that path is the pdf.js case.
- **Routing (decided):** previewable types open in the viewer, including attachments;
  **Download** in the viewer toolbar copies the cached file and honours **Ask where to
  save each file**. Open questions left to the implementation: extension vs. MIME
  precedence and how page-triggered downloads without a click are bounded.
- **Save marking:** reuse the download path's existing NTFS origin handling and
  prove the copy keeps `ZoneId=3` (the packaged gates already check marking for
  downloads). Do not rely on a copy primitive preserving alternate streams by
  accident.
- **DOMPurify needs a DOM.** Options: run DOMPurify with jsdom in the utility process
  (check licenses/size), or sanitize inside a dedicated script-enabled but
  network-denied sanitizer page that is never the document view. Recommend the
  utility-process route; record the measured dependency cost. `htmlparser2` is
  already a dependency (bookmark import) but is not a sanitizer substitute.
- **Zip caps:** check the DOCX central directory (entry count, declared
  uncompressed sizes, ratio) before handing bytes to the converter, cap the input
  file size, run the converter with a heap limit and a wall-clock deadline, and
  kill/replace the process on breach. Red/green fixtures: zip bomb, truncated zip,
  oversized entry, deeply nested XML.
- **Plain text:** decode UTF-8/UTF-16 by BOM, render via text nodes only, cap the
  rendered size with an explicit "truncated" note; pretty-print JSON only under a
  parse-size cap, otherwise show raw text.
- **Links in rendered documents:** a click in the sandboxed view is a navigation
  attempt; route it through the tab's normal protected navigation (scheme policy,
  Shield attached first). Drop non-web schemes at render time and again at
  navigation time.
- **Load images:** relax only `img-src` to `https:` (and explicit `http:` per the
  HTTPS-first rules) on that one document after the click, using the tab's own
  session so Shield and private isolation apply.

## Proposed sub-slices (each with its own gates, docs and commit)

1. **Viewer backbone:** routing, per-profile viewer cache (normal cleared on exit,
   private cleared with the last private window), trusted toolbar (Save with
   marking, Open with system app on explicit click, zoom, Print), plain-text view and
   "Can't preview this file" page.
2. **PDF:** built-in viewer spike and narrowly scoped allowance; pdf.js fallback only
   if the spike documents a safety blocker.
3. **Markdown:** markdown-it/marked (license + maintenance check), raw HTML off,
   sanitized, View source, Load images.
4. **DOCX:** converter selection, utility-process isolation and zip caps, DOMPurify,
   Load images.

## Acceptance evidence (per sub-slice, as applicable)

- The fixture server observes **exactly one** request for a one-time-link, a POST
  result and an authenticated document; viewing, zooming, printing and saving
  cause no further requests.
- A document view has no `window.horizon`, no Node, no IPC; an embedded `<script>`,
  inline handler, `javascript:` link, `<meta refresh>`, form and remote image do
  not execute/load; CSP is observed on the actual response.
- Only the internal PDF extension is allowed; other `chrome-extension://` targets
  stay refused. Blocked-request counts and the request inspector still work, and a
  cold-load blocked request inside a document (Load images) never reaches the
  fixture.
- Saved copy in Downloads has `Zone.Identifier` with `ZoneId=3`; Open with system
  app never runs without the click; executables are never opened.
- Cache files are gone after normal exit and after the last private window closes
  (checked on disk, not inferred from UI).
- A playing audio tab keeps audible, unpaused playback with fresh timeupdate events
  while documents open, render, switch and close (loop-safe evidence as in BUG-068).
- DOCX zip-bomb and oversize fixtures are refused visibly without hanging the UI.
- Typecheck, lint, build, unit, affected native suites, full `npm test` and a fresh
  packaged run; dependency licenses recorded in README licensing notes.
