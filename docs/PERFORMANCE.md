# VOID HORIZON — Performance

Local, repeatable measurements of the current development build. These are **not**
pass/fail budgets, not a Brave comparison and not a daily-driver gate. They exist so later
changes can be compared against a named baseline on the same machine.

## Run it (PowerShell, from the repository folder)

```powershell
cd "C:\Void Horizon"
npm run bench
```

`npm run bench` builds, then runs `bench:runtime` and `bench:startup` (about 3 minutes).
Both open real windows, and the runtime benchmark plays the fixtures' low 440 Hz test tone.
After a build, each part runs on its own and accepts sample counts:

```powershell
npm run bench:runtime -- --rounds=12 --decision-passes=150 --init-samples=5
npm run bench:startup -- --samples=8
```

Results (git-ignored): `test-results\perf-results.json` and
`test-results\perf-startup-results.json`. They contain summaries (count/min/p50/p95/p99/
max/mean, nearest-rank percentiles), bounded raw samples, list versions, method notes and an
environment record. That record holds OS, CPU model, logical CPUs, RAM, runtime versions and
commit only. A unit test checks that it contains no host name, user name, home or temp path.
Profiles live in fresh `%TEMP%\void-horizon-perf-*` / `void-horizon-perf-startup-*`
folders and are left for inspection; the owner's profile, Brave, Downloads and the clipboard
are never touched. Only loopback `*.localhost` fixtures are contacted.

## What is measured

**Every timed page load is also a protection check, judged at the server.** The benchmark
page (`test/fixtures/perf-page.ts`) loads 48 images, 8 scripts and a third-party frame with
4 images. It also makes 8 requests that the real bundled EasyList/EasyPrivacy block (paths
probed against those lists, not the fixture-only `ads.localhost` rules), plus one
annoyance request that only Strict's Fanboy list blocks. For each sample, `test/perf/checks.ts`
requires that no blocked request reached the server, the Strict-only request arrived only in
Balanced, every allowed resource arrived exactly once, and the per-tab blocked counter equals
the blocked count. A PCM audio tab started first must still be audible, unpaused and the
same document at the end (Audio is King).

| Benchmark | Measurement | How |
| --- | --- | --- |
| Startup | spawn → first website request | Production `main.js` via `electron.exe`, isolated `--user-data-dir`, explicit address; timed at the fixture server. `BrowserShell.open` awaits the trusted UI before navigating, so this includes Shield init, window and UI load. |
| Startup | spawn → page load signal | The page's `load` handler fetches `/perf-loaded`; timed at the server. |
| Startup | production process-tree memory | 2 s after load, CIM sums working set and private bytes of `electron.exe` and its descendants (`scripts\process-tree-memory.ps1`). A refused query is reported as unavailable. |
| Runtime | Shield initialization | Production `initializeShield` with bundled lists: hash checks plus Balanced and Strict engines. |
| Runtime | per-request decision | `HorizonShield.decide` (request parsing + engine match) over the page's 71 subresource requests; 20 warm-up passes discarded. Excludes Electron's webRequest dispatch/IPC. |
| Runtime | protected page load | `TabManager.navigate` → load signal at the server, and the page's own Navigation Timing `loadEventStart`. Balanced/Strict × inspector closed/capturing/paused, rotated each round, one warm-up per configuration. |
| Runtime | tab activation | `window.horizon.command({action:'activate'})` round trip measured in the trusted UI renderer: IPC, ownership checks, activation, layout and state snapshot. Excludes paint. |
| Runtime | memory by process type | `app.getAppMetrics()`, 5 readings 500 ms apart, at 2 tabs, 8 tabs, and after closing 6 tabs plus 3 s. |

## Pre-release snapshot — 2026-10-21 (Electron 44.9.3)

Same machine and harness, warm OS cache. Not a controlled comparison or a Brave comparison.

| Measure | Result |
| --- | --- |
| Shield init p50/p95 (n=5) | 350 / 522.4 ms |
| Shield decision Balanced / Strict p50/p95 (n=10,500 each) | 3.9 / 7.0 µs; 3.9 / 7.5 µs |
| Fixture page load signal p50 (inspector closed) | 55.4 ms |
| Tab command round trip p50/p95 (n=40) | 5.9 / 7.7 ms |
| Harness working set p50: 2 tabs / 8 tabs / after closing 6 | 1760.8 / 2283.1 / 1556.3 MiB |
| Startup page load p50/p95, fresh profile (n=8) | 954.2 / 974.5 ms |
| Startup page load p50/p95, reused profile (n=8) | 949.5 / 981.3 ms |
| Startup process-tree working set p50 (6 processes) | 860.8 / 862.4 MiB |
| Soak, 300 tab cycles + 20 crash recoveries | contents/listeners/processes back to baseline; working set +1.6% first→last sample |

Every timed load was server-verified as protected and started audio kept playing.
Full side-by-side with 2026-10-17: [PRERELEASE-2026-10-21](PRERELEASE-2026-10-21.md).

## Audit snapshot — 2026-10-17

Fresh `npm run bench:runtime` on Windows 11 Pro 10.0.26300 x64, AMD Ryzen AI 9 365
(20 logical CPUs), 23.1 GiB RAM, Electron 44.7.2 / Chromium 152.0.7977.149.
Incoming implementation is `0aeb7db`, audit base HEAD `cfc3d6e`; uncommitted audit
tools/docs are reflected by `uncommittedChanges: true`. Browser code and bundled
October 10 filters are unchanged. Other desktop applications were running; power
plan/AC state was not recorded. The native source/package suites finished first.

| Measurement | p50 | p95 | Samples |
| --- | --- | --- | --- |
| Shield Balanced + Strict initialization | 420.4 ms | 573.4 ms | 5 |
| Shield decision, Balanced | 3.6 microseconds | 6.8 microseconds | 10,500 |
| Shield decision, Strict | 3.6 microseconds | 6.8 microseconds | 10,500 |
| Tab activation command round trip, 8 tabs | 5.8 ms | 6.8 ms | 40 |
| Protected page load, Balanced / inspector closed | 59.2 ms | 74.1 ms | 12 |
| Protected page load, Strict / inspector closed | 58.2 ms | 68.4 ms | 12 |

Runtime harness process working set (private bytes), p50: 2 tabs **1844.3 MiB
(1355.0 MiB)**; 8 tabs **2289.1 MiB (1336.5 MiB)**; after closing 6 tabs and settling
3 seconds **1589.3 MiB (1091.3 MiB)**. This includes the benchmark main process,
engines, browser UI, GPU, utilities and fixture renderers; it is not the ordinary
production-startup memory measurement or a leak diagnosis. GC and scheduling make
the initial/final samples unsuitable for treating every difference as retained data.

All timed fixture loads passed server-observed blocking/allowed-content assertions;
started audio retained its document and continued advancing. Timer median overhead
was zero at the reporting resolution, not proof of zero measurement overhead.
Results are a local baseline, with no acceptance budgets or named Brave comparison.
Logs/retained raw data (ignored): `audit-2026-10-17-bench-runtime.log` and
`audit-2026-10-17-perf-results.json` in `test-results/`.

Fresh `npm run bench:startup` also passes, default 8 samples per kind (plus the
warm-up/priming launches), using the production entry point and fresh/reused TEMP
profiles. Every launch passes server-observed protection/allowed-resource checks.

| Startup kind | First request p50 / p95 | Loaded p50 / p95 | Tree working set p50 | Tree private p50 |
| --- | --- | --- | --- | --- |
| Fresh profile | 886.6 / 975.3 ms | 1000.2 / 1122.9 ms | 865.2 MiB | 547.4 MiB |
| Reused profile | 867.2 / 2787.3 ms | 988.1 / 2868.6 ms | 866.0 MiB | 543.5 MiB |

Each tree has six processes, measured two seconds after load. This is a warm OS
file-cache measurement, not cold-boot startup. With n=8 the p95 is the maximum;
the slower reused-profile sample has no established cause. No claim of improvement
over the older snapshot or Brave is made. Evidence: `audit-2026-10-17-bench-startup.log`
and `audit-2026-10-17-perf-startup-results.json` (ignored `test-results/`).

## Baseline — 2026-10-10

Environment: Windows 11 Pro 10.0.26300 x64, AMD Ryzen AI 9 365 (20 logical CPUs),
23.1 GiB RAM, display at 200% scale. Electron 44.7.0 / Chromium 152.0.7977.130 / Node
24.21.0 (embedded); harness Node 24.19.0. Commit `f12dcb1`; only `README.md` and
`docs/ARCHITECTURE.md` were uncommitted (the results record `uncommittedChanges: true`).
Lists: bundled EasyList and EasyPrivacy `202610101521`, Fanboy's Annoyance List
`202610101929`. Power plan and AC/battery state were not recorded. Other desktop applications
were running; the machine was not isolated.

### Startup (production entry point, n = 8 per kind)

| Kind | spawn → first request p50 / p95 | spawn → loaded p50 / p95 | Process tree (6 processes) working set p50 | private p50 |
| --- | --- | --- | --- | --- |
| Fresh profile | 828.0 / 846.2 ms | 922.1 / 947.0 ms | 864.4 MiB | 555.8 MiB |
| Reused profile | 822.4 / 833.3 ms | 922.0 / 947.3 ms | 863.9 MiB | 559.0 MiB |

### Runtime

| Measurement | p50 | p95 | p99 | max | n |
| --- | --- | --- | --- | --- | --- |
| Shield init, Balanced + Strict | 363.0 ms | 501.5 ms | — | 501.5 ms | 5 |
| Decision, Balanced | 3.7 µs | 6.8 µs | 7.8 µs | 307.7 µs | 10,500 |
| Decision, Strict | 3.7 µs | 7.0 µs | 8.8 µs | 6,271.4 µs | 10,500 |
| Tab activation round trip (8 tabs) | 5.5 ms | 6.5 ms | — | 9.4 ms | 40 |

`process.hrtime` timer overhead was p50 0 µs / p99 0.1 µs, so per-call decision numbers are
resolution-limited near 0.1 µs. Single maxima in the milliseconds (6.3 ms Strict here; 4.4 ms
Balanced in an earlier run) coincide with no particular request. Garbage collection or
scheduling is the likely cause, but that is not attributed.

Protected page loads, navigate → server load signal (page `loadEventStart` in brackets), n = 12:

| Configuration | p50 | p95 / max |
| --- | --- | --- |
| Balanced, inspector closed | 54.6 ms (50.1) | 59.4 ms (55.0) |
| Balanced, inspector capturing | 54.1 ms (50.0) | 72.1 ms (67.0) |
| Balanced, inspector paused | 52.9 ms (47.9) | 56.7 ms (52.2) |
| Strict, inspector closed | 52.8 ms (47.9) | 57.8 ms (52.5) |
| Strict, inspector capturing | 54.5 ms (49.5) | 58.5 ms (53.8) |

Memory, `app.getAppMetrics()` p50 private bytes (working set):

| State | All processes | Browser (main + harness) | GPU | Tab renderers | Utility |
| --- | --- | --- | --- | --- | --- |
| 2 tabs (8 processes) | 1,392 MiB (1,859) | 505 MiB (542) | 480 MiB (524) | 4: 380 MiB (648) | 2: 28 MiB (145) |
| 8 tabs (14 processes) | 1,401 MiB (2,323) | 509 MiB (548) | 287 MiB (334) | 10: 577 MiB (1,295) | 2: 29 MiB (146) |
| After closing 6 tabs | 1,155 MiB (1,630) | 509 MiB (547) | 252 MiB (303) | 4: 365 MiB (634) | 2: 29 MiB (146) |

"Tab" processes include the trusted UI renderer and the out-of-process cdn frame.

## Reading these numbers

- **Run-to-run variance.** Across the same day's full-count runs (6 runtime, 3 startup),
  p50s stayed within page loads 52–59 ms per configuration, activation 5.0–5.5 ms,
  decisions 3.6–3.7 µs, startup 805–828 ms to first request and production tree
  860–869 MiB working set. Shield init p50
  ranged 314–363 ms, and runtime memory moved by up to about 200 MiB between runs (mostly
  GPU and the harness main process). Compare like with like and repeat before concluding.
- **No measurable inspector or Strict cost at this page size.** Configuration differences
  are within the run-to-run spread. This says nothing about very request-heavy pages.
- **One unexplained outlier.** One development run had a single 2,077 ms Strict + capturing
  load. It was not reproduced in about 240 later timed loads, and it predates raw-sample
  output, so it cannot be attributed. If it recurs, `rawPageLoads` in the results shows
  whether the time was inside the page (Navigation Timing) or outside it.
- **Runtime memory is inflated by the harness.** The Browser process also holds the
  fixture server and engines from the five initialization-timing samples. Use the startup
  benchmark's production process tree for app memory. The production main process keeps
  both engines plus the bundled list texts (for rollback) resident.
- **Summed working sets overcount.** Shared DLL pages are counted once per process.
  Private bytes are the better aggregate; neither equals Task Manager's "Memory" column.
- **The GPU process is large** (about 250–530 MiB private) and varies with window
  composition at 200% scale. It was not investigated further in this slice.
- **Not cold boot.** One discarded launch warms the OS file cache first. Cold-boot and
  first-ever-install startup are not measured.
- **Test-only switches.** The runtime harness disables Chromium's native occlusion
  calculation (`test/harness.ts`), as all Electron suites do. Production keeps the default.
  The startup benchmark uses production defaults.
- **Not measured:** HTTPS/TLS or real-network pages, heavy real-world sites, input latency
  and paint/frame timing, scrolling, long-session growth, suspend/resume, battery power and
  packaged builds.

## Brave comparison

Not run. A future comparison needs a named Brave version and Shields settings, an
explicitly separate throwaway Brave profile (never the owner's) and the same fixture,
machine and methodology, with server-verified blocking on both sides. It must not be
reduced to one run or one headline number.
