# Pre-release maintenance and evidence — 2026-10-21

Claude Code, owner-requested automated pre-release work: runtime/dependency recheck,
fresh benchmarks, soak and crash recovery, and the intermittent BUG-065/066 failures.
Windows 11 Pro 10.0.26300 x64, Ryzen AI 9 365, 23.1 GiB, Wi-Fi; Node 24.19.0 / npm 11.17.0.

## Runtime and dependencies

| Item | Before | After | Decision |
| --- | --- | --- | --- |
| Electron | 44.9.0 | **44.9.3** (exact pin) | Security release: 69 backported ANGLE/Chromium/PDFium/Skia/V8 fixes ([electron#55149](https://github.com/electron/electron/pull/55149)), including use-after-free fixes. 44.9.1/44.9.2 carry no notes. Chromium version string stays 152.0.7977.167 (backports); Node 24.22.0. |
| Electron 45.0.0 | — | not adopted | New major released hours before this review. 44 remains supported; migrating is a separate decision with its own breaking-change review. |
| tldts / tldts-core | 7.4.18 | **7.4.19** | Upstream public suffix list update only ([CHANGELOG](https://github.com/remusao/tldts/blob/master/CHANGELOG.md)). Ghostery's own `tldts-experimental` stays 7.4.18 by its range. |
| Dev tools (eslint, typescript-eslint, @types/node, TypeScript 7) | — | unchanged | Not shipped; no advisories. TypeScript 7 is a major. |
| `npm audit` | 3 moderate | 3 moderate | Same BUG-083 Mammoth → argparse → sprintf-js nodes; packaged build still excludes them. 0 high/critical. |

The internal `-before-unload-fired` emitter that `TabManager.closeTab` relies on is
identical in the 44.9.0 and 44.9.3 sources (`shell/browser/api/electron_api_web_contents.cc`),
and beforeunload passes 5/5 plus 25 repeats on 44.9.3.
Commands: `npm view electron dist-tags`, `npm outdated --json`, `npm audit --json`,
`npm install --save-exact electron@44.9.3 tldts@7.4.19`, clean `npm ci`,
`npm run setup:electron`, `npx electron --version` → v44.9.3.

## Final gates (Electron 44.9.3, with BUG-094 and harness fixes)

| Command | Result |
| --- | --- |
| `npm run build`, `npm run typecheck`, `npm run lint` | PASS |
| `npm test` | **785/785** (253 unit + 532 native), exit 0. Clipboard 12/12 with backup restored and verified; HTTPS 14/14; accessibility 85/85 |
| `node scripts/package-windows.mjs --build-label=prerelease-2026-10-21` (+ `--fixture`) | PASS |
| `npm run test:packaged -- --build-label=prerelease-2026-10-21` | **72/72**; 68 app modules + 12 assets match; executed Electron 44.9.3 |
| `node node_modules/electron/cli.js tools/soak-lifecycle.mjs final-1021 300` | PASS (all hard checks below) |

Candidate: `release\prerelease-2026-10-21\VOID HORIZON-win32-x64\VOID HORIZON.exe`,
SHA-256 `1931FA2A7D3D636CDF635EB6CD11C2B2AB501500A58A371CD78441761BC3185F`.

## Benchmarks (`npm run bench:runtime`, `npm run bench:startup`)

Same harness and machine as the 2026-10-17 audit (then Electron 44.7.2); warm OS
cache, n as shown. Not a controlled comparison and not a Brave comparison.

| Measure | 2026-10-17 | 2026-10-21 |
| --- | --- | --- |
| Shield engine init p50/p95 (n=5) | 420.4 / 573.4 ms | 350 / 522.4 ms |
| Shield decision Balanced p50/p95 (n=10,500) | 3.6 / 6.8 µs | 3.9 / 7.0 µs |
| Tab command round trip p50/p95 (n=40) | 5.8 / 6.8 ms | 5.9 / 7.7 ms |
| Harness working set p50: 2 tabs / 8 tabs / after closing 6 | 1844.3 / 2289.1 / 1589.3 MiB | 1760.8 / 2283.1 / 1556.3 MiB |
| Startup fresh / reused, page load p50 (n=8) | 1000.2 / 988.1 ms | 954.2 / 949.5 ms |
| Startup fresh / reused, page load p95 | 1122.9 / 2868.6 ms | 974.5 / 981.3 ms |
| Startup process-tree working set p50 | 865.2 / 866.0 MiB | 860.8 / 862.4 MiB |

Every timed load was server-verified as protected; started audio kept playing.
Fixture page loads with the inspector closed/capturing/paused stay within 55–59 ms p50.

## Soak and crash recovery (`tools/soak-lifecycle.mjs`)

300 cycles of new tab → protected fixture page → close, with a started audio tab
playing throughout; then 20 renderer crashes (alternating background/active tabs)
with Reload recovery; then a crash of the playing tab itself.

| Check | Run 1 (pre-BUG-094) | Final |
| --- | --- | --- |
| Closed tabs destroy their webContents; contents/tabs/processes return to baseline | PASS | PASS |
| Window/UI/audio-tab listener counts unchanged | PASS | PASS |
| Shield blocks first-request ads/trackers at the end | PASS | PASS |
| Started audio plays through all 300 cycles and every crash | PASS | PASS |
| Shell responsive after each crash; Reload recovers every page | PASS (20/20) | PASS (20/20) |
| Crashed playing tab goes silent; recovery does not auto-start media | PASS | PASS |
| Crashed tab explains itself (Crashed label, Reload guidance) | **FAIL → BUG-094** | PASS |
| Working set, first sample → cycle 300 | 1142.7 → 960.8 MiB (−15.9%) | 794.9 → 807.6 MiB (+1.6%) |

Main-process heap stayed 11–19 MiB. No accumulation was observed; memory is reported
as observed, not as a leak verdict for longer sessions.

## Defects and intermittent failures

- **BUG-094 (new, Verified/Closed):** a crashed page left a silent blank tab. Fixed with
  a Crashed label, "Page stopped working" and Reload guidance; RED/GREEN native check.
- **BUG-066 (closed, environmental):** HTTPS fixture requests aborted with
  `ERR_NETWORK_CHANGED` when Windows reported IP-address/Wi-Fi changes (about every
  9 minutes here; 4/105 runs). The suite now proves that cause from a Chromium network
  log before a single rerun, and keeps the log on failure.
- **BUG-065 (Investigating):** 50/50 repeat runs and three full runs pass; no new evidence.
- **Clipboard suite:** content copied from a Chromium browser carries "Chromium internal
  source …" metadata formats; these are now dropped on restore, and a clipboard the
  suite cannot restore reports NOT RUN instead of stopping `npm test`.

## What these runs do not establish

Owner hands-on use of the candidate, physical input/DPI/Narrator, real-site behavior,
long multi-day sessions, GPU-process crashes, a named Brave comparison, signing or a
clean install on another PC. Electron 45 migration is not evaluated.
