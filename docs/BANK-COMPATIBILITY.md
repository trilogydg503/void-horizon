# Bank application compatibility — BUG-120

Owner report, October 28, 2026: KeyBank's contact-information review confirmation
does not advance or show a spinner in VOID HORIZON; Brave advances. Owner subsequently
reports the failure with Shield off and third-party cookies allowed. The screenshot
initially showed Strict. Do not copy contact details or application identifiers into
evidence. No completed application or financial transaction has been performed by the agent.

## Current evidence

- Source is 0.1.4 / Electron 45.0.0; installed `current` points to app-0.1.4.
- Typecheck/lint/build PASS; existing units 298/298 on the host. Sandbox-only runs
  failed at restricted native process/junction operations and are retained separately.
- A fresh-profile public-page-only probe, using current cached lists and Strict,
  twice received main-frame -337 / ERR_HTTP2_PROTOCOL_ERROR. Shield allowed the request.
  This does not reproduce the owner's later button failure or establish its cause.
- A diagnostic HTTP/1.1 comparison did not finish within the parent probe's 45 s
  limit. No transport change is proposed for release builds.
- Form submission, click-time errors, server responses and successful progression:
  NOT RUN by the agent. No bank-specific exceptions, UA changes or policy changes.

## Owner-operated diagnostic

This is test automation outside release packages. It starts a fresh temporary profile,
opens the bank's public application page and local Developer Tools, and performs no
automatic form interaction. It does not attach to an existing browser. You operate any
application steps yourself. A fresh profile does not resume your existing application;
avoid starting a duplicate application. If the public page fails to load, stop there.

```powershell
cd "C:\Void Horizon"
npm run build
node .\tools\compatibility\keybank-public.mjs --interactive
```

Developer Tools' Console shows live site errors locally. Any screenshot shared for
diagnosis should contain only the error, with contact details, identifiers and tokens
removed. Do not export a HAR, cookies or request/response bodies. Close the diagnostic
browser window to finish; the parent deletes its temporary profile after Electron exits.
No restart or setting change is made to the installed browser.

The saved report `test-results/bank-owner-diagnostic.json` contains only list metadata,
redacted registrable-domain request decisions (last 200), numeric load/status errors,
counts of generic JavaScript error categories, and structural element counts. It never
contains console message text, form values, paths, queries, credentials or payloads.
Developer Tools itself displays sensitive information locally; the report does not export it.
Do not mistake report creation or a successful landing-page load for a successful signup.

For a read-only public-page probe, omit `--interactive`; output is
`test-results/bank-public.json`. Optional `--http1` is a test-only transport comparison,
writing `bank-public-http1.json`; it is not a recommended browsing workaround.

## Submit path (Claude Code, 2026-10-28, static read of public bundles)

`ao-prospect/bundle.js`: the modal's submit button (`data-analytics-aox="looks good to me"`)
→ `validateModalForm` → `onNextDigital` → POST validate-address → POST initiate-application.
Errors are caught, logged to the Console ("Error getting bank and branch location", or an
`INITIATE_FAILURE` event) and swallowed. A failed request therefore leaves the dialog open
with no message. The page also runs Akamai Bot Manager and iovation. VOID HORIZON's UA still
carries `Electron/45.0.0` and an app token; Brave's does not. Hypothesis only: an
Electron-identified client fails bot management on the protected POSTs. The decisive local
observation is the owner's Console/Network entry for those two POSTs at click time.

## Candidate fix and owner check

**Result (2026-10-28): owner-confirmed PASS.** With the source build at `0930ef7`, Looks Good
To Me advanced. BUG-120 is Verified/Closed. The cause attribution (bot management versus the
Electron UA) remains an inference: the UA was the only change, and it fixed the step.

Owner-approved: VOID HORIZON now sends the plain Chromium user agent (BUG-120 entry). To
check it, close every installed VOID HORIZON window first. A second launch only forwards to a
running copy, and the installed 0.1.4 does not have the change. Then run the source build
(`npm start`); it opens the same normal profile. Resume or restart the application and click
Looks Good To Me. A spinner followed by the next step
is a PASS, recorded as owner-confirmed. If it still stalls, the user agent was not the cause:
revert the fix commit and use the owner-operated diagnostic below to read the two POSTs'
Network status.

Next if it still fails: identify the request or JavaScript error at confirmation, reproduce its relevant
browser behavior with fake data on a local fixture, then make a targeted fix and have
the owner confirm progression. The current cause remains unknown.
