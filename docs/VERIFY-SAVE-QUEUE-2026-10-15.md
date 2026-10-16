# BUG-070 Save As admission — 2026-10-15

Unanswered initial Save As choices are limited to eight per window, including
completed transfers. This is separate from the existing eight-active-transfer
limit. Further transfers are refused with a visible interrupted row before a
staging file or dialog is allocated. Answer a choice to admit another download.
The refusal occurs after Chromium provides the download response; it does not
promise to prevent the initial server request.

Files and choices already waiting stay intact. Refusal rows can be pruned, so
history stays within 100 records. Windows in the same normal session and private
windows have independent allowances. No reload, playback or request hook changed.

Windows 11 Pro 10.0.26300 / Node 24.19.0 / Electron 44.7.2:

- `npm run build`, `npm run typecheck`, `npm run lint`: PASS.
- `npm run test:save-as`: **22/22 PASS**, exit 0, with approved native process access.
  The new check fills eight completed unanswered transfers, refuses 105 more,
  checks the 100-row cap and identical original bytes, observes the rendered
  explanation, tests independent normal/private owners, resumes after a choice,
  and verifies serialized dialogs, cleanup and fresh audible media updates.
- `git diff --check`: PASS.

Evidence: ignored `test-results/catchup-queue-verified.log`. Earlier test runs caught
fixture bookkeeping errors: destroyed windows lose their live ID, and unrelated
Save-failed fixtures intentionally retain Unconfirmed files. The final test keeps
stable owner IDs and compares only its newly allocated files against its initial
snapshot. It preserves those unrelated retained fixture files.

The full source run is in progress for the combined milestone. Native Save As
dialog answers are stubbed; the real Windows picker presentation remains a manual gate.
Owner profiles/downloads are untouched; fixture files live under TEMP.
