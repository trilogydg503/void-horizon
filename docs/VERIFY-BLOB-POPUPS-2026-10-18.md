# BUG-087 — embedded-frame blob popup repair

Incoming `main` / `8554f68`, Windows 11 Pro 10.0.26300 x64, Electron 44.9.0 /
Chromium 152.0.7977.167 / embedded Node 24.22.0. Core dependency pins, profiles,
Shield hooks, TLS and remote isolation preferences remain intact.

Implementation committed as **`be23e94`**; the fixing-hash record and final handoff
accompany the ensuing documentation commit. The text editing plan is `80f0498`.

## Root cause and reviewed route

The October 17 probe reproduces on 44.9.0: a top frame opens its blob, but a
cross-origin child is refused because `handleWindowOpen` compares the blob with
the top frame's origin. The handler's documented fields identify no source frame.
The new contents' `opener` is also insufficient: Chromium can suppress that
relationship for a child-site blob, even when the child opens its own document.

The first **cancellable native `will-frame-navigate` event** supplies the real
initiating frame. The repair holds a syntactically valid web-origin blob candidate
unshown and unadopted until that event. It requires a non-canceled main navigation,
exact target URL, matching session, unchanged opener top-frame identity, live
initiator in that opener's frame tree and matching blob/initiator web origins.
Only then does it adopt a hardened tab before the load proceeds. Missing, foreign,
opaque, stale or already-canceled evidence fails closed. No referrer, focused frame,
page origin claim, injected bridge, extension privilege or internal hook is used.

Candidates consume the existing one-gesture grant and are bounded to eight per
manager with a five-second initial-navigation deadline. Failure, owner/opener close
or destruction cancels admission and removes temporary listeners/timers. Rejected
contents close on the next event-loop turn, outside Chromium's navigation observer.
HTTP/about:blank popups retain the existing immediate protected adoption path.

Reviewed primary sources, alongside installed pinned typings and native evidence:

- [Electron window-open handler fields](https://www.electronjs.org/docs/latest/api/web-contents#contentssetwindowopenhandlerhandler)
- [Cancellable frame navigation and initiator](https://www.electronjs.org/docs/latest/api/web-contents#event-will-frame-navigate)
- [Native opener relationship](https://www.electronjs.org/docs/latest/api/web-contents#contentsopener-readonly)
- [Pinned creation implementation](https://github.com/electron/electron/blob/v44.9.0/lib/browser/api/web-contents.ts)
- [Pinned guest creation](https://github.com/electron/electron/blob/v44.9.0/lib/browser/guest-window-manager.ts)

## Evidence

| Command / ignored evidence under `test-results/` | Result |
| --- | --- |
| `npm run typecheck` baseline | PASS; `bug087-baseline-typecheck.log` |
| `node node_modules/electron/cli.js tools/audit-2026-10-17-popups.mjs` baseline | Reproduced child refusal with top positive control; `bug087-baseline-popups.{json,log}` |
| Same original probe after fix | Top and child accepted; `bug087-green-popups.{json,log}` |
| `node node_modules/electron/cli.js tools/bug087-late-popup-spike.mjs` | Bounded discovery spike proves native initiator even with null opener; native pre-navigation cancellation control; `bug087-late-spike.{json,log}` |
| `npm run build`, `npm run typecheck`, `npm run lint` | PASS; `bug087-{build,typecheck,lint}.log` |
| `node --test out/test/unit/blob-popup.test.js` | PASS 5/5; `bug087-unit.log` |
| `npm run test:blob-popups` | PASS 8/8; `bug087-native.log` |
| `npm test` | PASS 750/750 (245 unit + 505 native), exit 0; `bug087-full.log` |
| `node scripts/package-windows.mjs --build-label=blob-popups-2026-10-18` and same with `--fixture` | PASS; `bug087-package-build.log` |
| `npm run test:packaged -- --build-label=blob-popups-2026-10-18` | PASS 61/61, exit 0; `bug087-packaged.log` |

Full source includes existing PDF popup/export 22/22, viewer 26/26, media 13/13,
Save As 22/22, new blob checks 8/8, five accessibility scales 17/17 each, HTTPS14/14,
startup7/7 with zero captured cache errors, idle sockets2/2 with zero endpoints and
launcher6/6. No source/test changes followed the build used by this complete run;
static packaging used those same compiled files while its native suites ran serially.

## Verified Windows candidate

`release\blob-popups-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
SHA-256: `216DDF3B632950D8E8AD2CC8543D7BB4A3CC8CC90C372E74DA91334C90ADC2CC`.
Keep the complete folder; `-fixture` is test-only. Previous clean-links, maintenance
and owner-accepted toolbar packages remain preserved. All 66 compiled app modules
and 12 curated assets match. Fuses/notices, library-only advisory exclusion,
production restart/startup/cookies, ASAR workers/conversion/PDF, shared blob controls,
private five-backend cleanup, downloads/origin marking and advancing audio PASS.
Actual packaged Electron 44.9.0 / Chromium 152.0.7977.167 / Node 24.22.0 verified.
Raw report retained as `bug087-packaged-results.json`. BUG-087 is Verified/Closed.
No new owner/manual acceptance, direct child-PDF/original-site claim, physical
printer/input/sleep, real clipboard/mail, fresh-runtime performance or Brave comparison.

Five units cover candidate syntax, exact live frame ownership/origin, missing/
canceled/stale navigation evidence, one-time adoption, teardown outside the observer
and owner/opener/load-failure cleanup. Eight native checks are shared between the
source suite and the ASAR companion: actual top/child/noopener loading, no Node/IPC,
session ownership, server-observed first-request blocking, opaque/gesture refusal,
repeated creation/destruction, private disposal and advancing audible background audio.

Foreign-origin blob URLs are refused by Chromium **before the app handler** in
these fixtures. A separate native control calls the real guard with a real
initiator from another same-origin view: the app cancels before the blob script's
marker request and destroys the rejected contents. This distinguishes native
Chromium refusals from tested application ownership enforcement. Eight repeated
child opens leave tab and opener-handler counts unchanged; no blocked script
reaches the server.

The original audit and focused suite use synthetic Electron input plus frame-local
`executeJavaScript(..., true)` for deterministic OOPIF routing; these are native
policy tests, not physical clicks or original-owner-site acceptance. A discovery
spike initially omitted test preload reply handlers; its harness was corrected.
That discovery spike uses `-add-new-contents` only to inspect/cancel its own hidden
fixture guests; the production repair uses the supported navigation event instead.
The native suite initially waited for an app decision on Chromium's earlier
foreign-blob refusal; it now records that distinct path. Neither is a new product bug.

Two idempotent Python patch scripts cover existing source/gate edits and replay
unchanged. No clipboard, owner profile/files, real printer/mail, OS trust/proxy/
defaults or global Git configuration is touched. Native suites run sequentially;
static packaging may run alongside them. No new dependency install or benchmark.

## Next feature

The owner-requested [text editing plan](PLAN-TEXT-EDITING.md) specifies selected-text
copy, editable-field cut/paste, standard shortcuts, native context menus, frame
targeting, plain-text paste evaluation, privacy and exact acceptance checks.
It is planned work; native Windows clipboard round trips have not been implemented
or manually accepted by writing that plan. It is committed as `80f0498`.
Original release/owner gates remain; BUG-083's upstream source-install advisory
retains its verified packaged mitigation. Next free bug ID remains BUG-089.
