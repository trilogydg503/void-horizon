# Planned slice — Site sharing

Status: **Planned, not implemented** (requested by the owner on 2026-10-15 for an
upcoming slice). Scope below is a proposal; confirm the interpretation with the
owner before building. Nothing here is verified capability.

Interpretation: a trusted-UI **Share** control for the current page — share its
real URL (and title) from VOID HORIZON to other apps or people, locally and only
on an explicit click.

## Platform facts checked on 2026-10-15

- Electron 44.7.0 `ShareMenu` / `sharingItem` are **macOS-only** (`@platform darwin`
  in `node_modules/electron/electron.d.ts`). There is no Electron API for the
  Windows 11 share sheet. Using it would need native interop
  (`IDataTransferManagerInterop`), which means a reviewed native module or helper;
  evaluate separately, do not assume it.
- Electron 44 clipboard calls are Promise-based. Tests must never write to the
  owner's real clipboard (an early manual probe overwrote it; see the end of
  `Bug Tracker.md`); verify through an injectable clipboard seam.

## Proposed first slice

- **Share** button and keyboard shortcut in the toolbar, opening a compact panel
  (trusted UI, focus-trapped like the other panels).
- **Copy link** — the tab's actual committed URL from the main process, never a
  page-supplied value. **Copy title and link** — title treated as hostile text
  (length-capped, control characters removed).
- **QR code** generated locally and rendered as SVG/canvas in the trusted UI; no
  online QR service. Check the library's license/maintenance or implement a small
  audited encoder with fixture tests.
- **Email link** — builds an encoded `mailto:` URL in main and opens it with
  `shell.openExternal` only after the click; page input never reaches
  `openExternal` unencoded.
- Optional **Copy without tracking parameters** — only removes a documented,
  reviewed list (e.g. `utm_*`, `fbclid`, `gclid`), shows the exact resulting URL
  before copying, and is labelled as such (no privacy claim beyond that).

## Rules

- Disabled for non-web pages (new tab, `about:blank`, saved-not-loaded tabs show the
  saved URL explicitly), `.onion`/`.i2p` explanations, and the document viewer's
  cache (share the original source URL, never a local path or internal protocol).
- Private windows: allowed, with a visible note that the link leaves the private
  window; nothing is logged to history or diagnostics.
- No telemetry, no link shortener, no upload, no account. The page's own Web Share
  API (`navigator.share`) is a separate decision; record its current behavior.
- Audio is King: opening/using the panel never reloads or pauses media.

## Acceptance evidence

- Clipboard seam receives the exact committed URL; a page that changes its title or
  pushes history cannot make Share copy a different origin than the address bar.
- `mailto:` fixture proves encoding of hostile titles/URLs and no call without a click.
- QR fixture decodes back to the exact URL.
- Panel focus/accessibility at 100–200% scale; playing tab stays audible.
- Typecheck, lint, build, unit, affected native suites, full `npm test`, packaged run.
