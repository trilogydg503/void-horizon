# BUG-063 verification — 2026-10-15

Reviewed the incoming cache-reuse fix on Windows 11 Pro 10.0.26300, Node 24.19.0,
npm 11.17.0, Electron 44.7.2 / Chromium 152.0.7977.149. No dependency changes.

Only regular cache files within 16 MiB and matching the incoming list length are
read for reuse. Other entries use the existing atomic replacement path. A failed
replacement preserves active protection and does not traverse linked directories.

- `npm run typecheck`, `npm run lint`, build in `npm test`: PASS.
- `npm test`, unit stage: 224/224 PASS, including all five new cache regressions.
- `npm test`, `test:updates` stage: 6/6 PASS. The panel repairs an oversized file
  while audio continues, new requests use updated rules, restart retains them,
  refused updates preserve protection and rollback restores the previous rules.
- `git diff --check`: PASS.

Evidence: ignored `test-results/catchup-2026-10-15-full.log`. The full run is still
in progress at this milestone; this records the completed cache gate only. Native
fixtures ran with approved access after sandboxed child spawning failed with EPERM.
Tests use disposable TEMP profiles, loopback servers and fixture files only.

The incoming PDF changes and shared documentation remain separate uncommitted work;
the next milestone reconciles their native evidence and the tracker/handoff hashes.
