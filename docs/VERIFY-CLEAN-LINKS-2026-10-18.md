# BUG-085 — preserve clean-link destinations

Base `main` / `a111fe2`, Windows 11 Pro 10.0.26300 x64, Electron 44.9.0 /
Chromium 152.0.7977.167 / Node 24.22.0. Follows the verified
[runtime/dependency milestone](MAINTENANCE-2026-10-17.md).

Implementation: `b993430`; fixing-hash and final handoff records accompany the
ensuing documentation commit. No package bytes change for that record.

## Behavior

Previously every YouTube route was filtered through a watch-page query allowlist.
Copy clean link turned `/results?search_query=ambient+music&si=tracking` into
`/results`, and removed `/redirect`'s destination. The fix removes only reviewed
YouTube share/ranking keys `si`, `pp`, `feature`, plus the existing generic `utm_*`
and click IDs. All other parameters survive: search, nested encoded destinations,
embed playback controls, watch time/playlist, repeated unknown keys, empty values
and fragments. Exact YouTube/subdomain matching excludes lookalike hosts.

The original URL and cleaned preview remain visible; Copy link still copies the
original. No navigation/reload or automatic sharing occurs. Amazon product
normalization is unchanged. No stronger privacy guarantee is claimed.

## Verification

| Command / evidence under ignored `test-results/` | Outcome |
| --- | --- |
| Build and `node --test out/test/unit/page-share.test.js` before helper fix | Expected RED: two new regressions fail; `bug085-red-{build,unit}.log` |
| `npm run build`, `npm run typecheck`, `npm run lint` | PASS; `bug085-{build,typecheck,lint}.log` |
| `node --test out/test/unit/page-share.test.js` | PASS 6/6; `bug085-unit.log` |
| `npm run test:share` | PASS 7/7; `bug085-share.log` |
| `node tools/audit-2026-10-17.mjs` | All four sharing results match; `bug085-probes.json`; original audit red JSON retained |
| `npm test` | PASS 737/737 (240 unit + 497 native), exit 0; `bug085-full.log` |
| `node scripts/package-windows.mjs --build-label=clean-links-2026-10-18` and same with `--fixture` | PASS; `bug085-package-build.log` |
| `npm run test:packaged -- --build-label=clean-links-2026-10-18` | PASS 53/53, exit 0; `bug085-packaged.log` |

Native Share tests replace clipboard and mail before creating any window, refuse
extra payloads/foreign tabs/closed-panel commands and verify actual clipboard-seam
values. Added YouTube cases use **saved-but-unloaded** tabs through the actual Share
UI and IPC, so no request goes to YouTube. Existing loaded loopback pages exercise
committed URL/title changes and private/document sharing. Background user-started
audio advances and stays audible throughout. ASAR controls require the actual
shipped helper to preserve search, redirect, embed and unknown query semantics.

Final typecheck/lint PASS (`bug085-{typecheck,lint}-final.log`). Full source includes
PDF 22/22, viewer 26/26, media 13/13, Save As 22/22, five accessibility scales 17/17
each, HTTPS 14/14, startup 7/7 with zero cache errors, idle sockets 2/2 with zero
endpoints and launcher 6/6. Native suites run sequentially. A final build compiles
the ASAR-only regression added after the full source run began; application code
did not change after that run began.

## Windows candidate

`release\clean-links-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
SHA-256: `A5A511A281D7AD255E6388683FEF90FC556F10906392F280F2632E9848AA6995`.
Keep the complete folder. The `-fixture` companion is test-only; older maintenance
and owner-accepted toolbar packages remain preserved. All 65 compiled app modules
and 12 curated assets match. Package checks verify fuses/notices and excluded
vulnerable CLI closure, production startup/cookies, ASAR link semantics/conversion,
private five-backend cleanup, download bytes/origin marking and advancing audio.
The actual companion runtime matches Electron 44.9.0 / Chromium 152.0.7977.167 /
Node 24.22.0. `packaged-results.json` is the final report; its maintenance predecessor
is retained as `maintenance-2026-10-17-packaged-results.json`.

BUG-085 is Verified/Closed. No new runtime performance benchmark was run; the old
audit snapshot still measures Electron 44.7.2. The source-install upstream
sprintf-js advisory remains BUG-083 (packaged mitigation verified in `a111fe2`).

The three BUG-085 Python anchor scripts apply and replay unchanged. A draft UI
selector was corrected before native execution; no extra product defect is inferred.
No owner profile/files/clipboard/printer/mail app touched. Test artifacts are ignored.
No manual clipboard paste, mail client, phone QR, original-site or physical acceptance
is claimed. Remaining BUG-087 needs browser-validated initiating-frame attribution;
do not weaken blob-origin policy to make that compatibility case pass.
