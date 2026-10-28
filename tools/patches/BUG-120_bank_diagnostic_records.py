"""Record the bank compatibility investigation without personal form data."""
from patchlib import apply

apply('BUG-120_bank_diagnostic_records', [
    ('README.md', '**October 28 — Download image / Copy image; 0.1.4 candidate gated.**',
     '**October 28 — bank signup compatibility investigation (BUG-120).** The owner reports\n'
     'a confirmation step that stalls even with Shield off. Cause unresolved; no general\n'
     'bank-compatibility claim. A temporary-profile, owner-operated diagnostic is documented\n'
     'in [BANK-COMPATIBILITY.md](docs/BANK-COMPATIBILITY.md).\n\n'
     '**October 28 — Download image / Copy image; 0.1.4 candidate gated.**'),
    ('Bug Tracker.md', '**Next free ID: BUG-120**', '**Next free ID: BUG-121**'),
    ('Bug Tracker.md', '| ID | Severity | Status | Title |\n| --- | --- | --- | --- |',
     '| ID | Severity | Status | Title |\n| --- | --- | --- | --- |\n'
     '| BUG-120 | High | Investigating | Bank application confirmation does not advance; fails with Shield off |'),
    ('Bug Tracker.md', '## Open bug summary',
     '## BUG-120 — Bank application confirmation does not advance\n\n'
     '- **Severity/status:** High; Investigating (site compatibility; cause unknown).\n'
     '- **Discovered:** 2026-10-28, owner-installed 0.1.4 / Electron 45.0.0.\n'
     '- **Reproduction:** KeyBank application contact-review confirmation; owner clicks '
     'Looks Good To Me. VOID HORIZON stays on the dialog; Brave shows a spinner and advances.\n'
     '- **Expected/actual:** confirmation advances; instead no visible activity. Owner '
     'reports the same with Shield off and third-party cookies allowed.\n'
     '- **Evidence:** owner screenshot (personal fields deliberately not transcribed); '
     'public-only fresh-profile probes twice fail main-frame -337 / HTTP2 protocol error '
     'with an allowed Shield decision; HTTP/1.1 comparison inconclusive. These do not '
     'reproduce the confirmation failure.\n'
     '- **Affected files/root cause:** unknown; filter, transport, site script and browser '
     'compatibility remain hypotheses. No broad exception or production policy change.\n'
     '- **Work so far:** test/compatibility/keybank-public.ts and parent launcher '
     'tools/compatibility/keybank-public.mjs; bounded redacted evidence, temp profile, '
     'test-only Developer Tools for owner-operated diagnosis. No automatic application actions.\n'
     '- **Verification:** typecheck/lint/build PASS; existing host units 298/298. '
     'Live signup/interactive diagnostic NOT RUN; public probe is not a signup verdict.\n'
     '- **Fix/commits:** no cause fix; diagnostic milestone in the ensuing commit. '
     'See docs/BANK-COMPATIBILITY.md for commands, privacy limits and next steps.\n\n'
     '## Open bug summary'),
    ('HANDOFF.md', '# HANDOFF — VOID HORIZON',
     '# HANDOFF — VOID HORIZON\n\n'
     '## 2026-10-28 — Codex: bank compatibility investigation, BUG-120\n\n'
     '- Incoming main 5e9be2c, clean. Source and installed current both 0.1.4. Owner '
     'reports KeyBank review confirmation stalls; Brave advances. Owner also tried Shield '
     'off and cookies allowed: still fails. Personal fields are not recorded.\n'
     '- No cause fix. Public landing-page-only probe twice reports HTTP2 -337 with Shield '
     'allow; HTTP/1.1 comparison inconclusive. Does not establish the button-failure cause.\n'
     '- Added test-only public probe and owner-operated mode with DevTools; parent creates '
     'and deletes a temp profile after Electron exits. No automatic form action. '
     'docs/BANK-COMPATIBILITY.md covers commands and redaction.\n'
     '- Baseline typecheck/lint/build PASS; host units 298/298. Sandboxed unit failures '
     'were environmental native-process/junction restrictions. Interactive mode and '
     'signup progression remain NOT RUN. No release, install, profile or Shield changes.\n'
     '- Open BUG-120 (High, Investigating); next free BUG-121. Earlier open bugs retained. '
     'Next: owner supplies redacted click-time Console error; local fake-data reproduction '
     'then targeted fix. This handoff is included in the ensuing diagnostic commit.\n'),
])
