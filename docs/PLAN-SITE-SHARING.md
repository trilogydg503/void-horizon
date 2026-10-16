# Planned slice — Site sharing

Status: **First slice implemented 2026-10-15** (Share panel: copy link, clean link, title
and link, email link, local QR; see `docs/ARCHITECTURE.md`). Still planned: Windows share
sheet (native interop), YouTube current-time option, a keyboard shortcut.

Confirmed scope (owner, 2026-10-15): **site page sharing** — share the page you are
on, e.g. an Amazon product link or a YouTube video. A trusted-UI **Share** control
shares the tab's real URL (and title), locally and only on an explicit click.

Notes for those examples: YouTube watch links can carry the current time (`&t=`) as
an explicit option only; Amazon product links commonly carry long `ref=`/tracking
parts, which is where "Copy without tracking parameters" (an exact, reviewed list,
previewed before copying) is useful. Never rewrite a link silently.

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
