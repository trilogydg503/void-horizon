# Embedded PDF original-save verification — 2026-10-15

Product commit: **`ad332a6`**, `main`. Owner acceptance of PDF viewing and printing
is separately recorded in `c8cdd3c`; no particular printer or private mode inferred.
BUG-076 is Verified/Closed for the original-copy paths below. Next ID: BUG-081.

## Reproduction and result

Before the fix, Save on a no-store embedded PDF whose URL expires after its first
response makes **two server-observed requests instead of one**, failing the native
regression (`test-results/bug076-red.log`). Original response bytes belong to the
browser component, outside the fetch-once document cache.

The fixed component reads ORIGINAL data in bounded blocks and passes a local
capability blob to the existing download manager. Native checks establish:

- Trusted Download PDF and the PDF component's own Save produce identical bytes
  and Windows `Zone.Identifier` / `ZoneId=3`, with exactly one HTTP request.
- Cancel then save uses the same received bytes; the native dialog answer is
  stubbed and ownership checked. These rows have redacted source and no network Retry.
- A form POST is observed exactly once; Save does not resubmit it. Replacing the
  PDF in the same iframe saves the new bytes with the new source label.
- A real 17 MiB PDF crosses the engine's initial 16,000,000-byte block boundary,
  saves with identical bytes/ZoneId and causes one GET.
- Private saving requests once, disposes component/session on close and retains
  only the explicitly saved file. Started background audio stays audible/unpaused
  with fresh timeupdate events throughout.
- Ten units exercise malformed/oversize/changed/truncated replies, concurrent
  work, timeout, late departure, object-URL revocation, installation authority,
  unready retry and the main-process initialization deadline.
- ASAR regression repeats one-time embedded saving with exact bytes/ZoneId and
  one request; the complete Windows package gate also covers the existing features.

## Exact commands and outcomes

Windows 11 Pro 10.0.26300; Electron 44.7.2 / Chromium 152.0.7977.149;
Node 24.19.0, npm 11.17.0, Python 3.14.7, Git 2.55.0.windows.3. Pins unchanged.

| Command | Result |
| --- | --- |
| `npm run typecheck` | PASS, exit 0 |
| `npm run lint` | PASS, exit 0 |
| `npm run build` | PASS independently and inside final `npm test` |
| `npm run test:pdf-popups` | **22/22 PASS**, exit 0; `test-results/bug076-native-verified.log` |
| `npm test` | **729/729 PASS**, exit 0: **234 unit + 495 native**; `test-results/bug076-full.log` |
| `node scripts/package-windows.mjs --build-label=pdf-original-save-2026-10-15` | PASS; `test-results/bug076-package.log` |
| Same package command with `--fixture` | PASS, separate test-only companion |
| `npm run test:packaged -- --build-label=pdf-original-save-2026-10-15` | **52/52 PASS**, exit 0; `test-results/bug076-packaged.log`, `packaged-results.json` |
| 28 related cache/queue/PDF/follow-up Python patch scripts | PASS, zero-change replay; exact list in HANDOFF |
| `git diff --check` | PASS |

Packaged freshness checks byte-match all **65 compiled app modules + 12 assets**,
plus executable fuses, shipped notices/provenance, production startup/cookies,
ASAR workers/viewer, downloads, private storage and media. Full source ran to exit
zero before the packaged native gate began, avoiding competing fixture windows.
Native execution/Git use approved access; no sandbox/TLS/permission flags weakened.
An expected rejected IPC log in negative tests is not a failed assertion.

## Candidate and scope

```powershell
& ".\release\pdf-original-save-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe"
```

Keep its complete folder; `-fixture` is test-only. Earlier packages remain intact.
At a playback stop, close the old build before launching the new one, because the
per-profile lock otherwise forwards the launch to the running process.
Executable SHA-256:
`766BD973AD25A571C767D27E99FD3BC6372A745FBA046A69F08E914446A8E35D`.

Export is limited to the first native PDF component in a tab, ORIGINAL copies up
to 100 MiB, one export per component at a time, five-second block/install and
30-second overall deadlines. A timed-out component must be reopened to retry.
Edited/annotated saves retain upstream behavior. No original-URL fallback, website
IPC/preload bridge, new network hook, dependency or persistent export cache added.
Revalidate these internal component APIs on Electron upgrades. Details and primary
upstream sources are in [ARCHITECTURE](ARCHITECTURE.md).

All fixtures use disposable TEMP profiles/files and loopback servers. No owner
profile, active playback, saved owner files, credentials, OS trust/proxy/DNS/firewall
or ACL settings changed. No actual printer invoked. Original owner-site Save,
native picker appearance, new clean install, live advisory/latest-version audit and
performance/Brave comparison are **NOT RUN**. Remaining manual release checks
and unrelated bugs retain their prior status; no daily-driver acceptance claimed.
