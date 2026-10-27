# CLAUDE.md — VOID HORIZON

> Claude Code companion to **`AGENTS.md`**. `AGENTS.md` is the shared
> Codex ↔ Claude Code contract and **wins on any conflict**. This file adds
> Claude Code–specific working habits only; it does not restate the contract.
> If you find a contradiction, follow `AGENTS.md` and record it in `HANDOFF.md`.

**VOID HORIZON** — Windows 11 clear-web browser with built-in ad/tracker
blocking (**Horizon Shield**). Tagline: **Own your horizon.**

## Project state

Current state lives in `HANDOFF.md`, not here. When this file was written
(2026-10-10) the project had **not started**: no repository, no source, no
lockfile, no test baseline. If `HANDOFF.md` is absent, treat the project as
greenfield and begin with **Phase 0 — Foundation** (see below).

## Every session, before editing

1. Read `AGENTS.md` completely. Then `README.md`, `Bug Tracker.md`,
   `HANDOFF.md`, and `docs/ARCHITECTURE.md` if they exist.
2. Inspect Git: `git status`, `git branch --show-current`, `git log --oneline -15`.
3. Verify the repository-local identity (never touch `--global`):

   ```powershell
   git config --local --get user.name
   git config --local --get user.email
   ```

4. Check the toolchain: `node -v`, `npm -v`, `git --version`, `python --version`
   (or `py -3 --version`).
5. Establish the current baseline (typecheck / lint / test / build) before
   changing anything, and report doc-vs-code discrepancies you find.

Inspection-only request → no edits, no commits. Implementation authorized →
inspect, then proceed without a redundant "should I go ahead?" question.

## NO HEREDOC — Claude Code specifics

The owner rule is absolute. Claude Code's default habits break it, so watch for:

- **Commit messages.** Never `git commit -m "$(cat <<'EOF' ...)"`. Use several
  `-m` flags, or write the message with the Write tool to
  `.git\VOID_COMMIT_MSG.txt` (inside `.git`, so it is never tracked) and run
  `git commit -F .git\VOID_COMMIT_MSG.txt`.
- **Creating files.** Use the Write tool. Never `cat > file <<EOF`,
  `python - <<EOF`, `node - <<EOF`, Bash `<<<` here-strings, or PowerShell
  `@" ... "@` / `@' ... '@` here-strings.
- **Running code.** No sprawling `python -c` / `node -e` one-liners. Write a
  readable script file and run it.
- This applies to docs and examples too: no heredoc snippets in README,
  HANDOFF, or Bug Tracker.

## Patching — the PY script method (owner preference)

For bug fixes and changes to existing source files, use a Python patch script
rather than ad-hoc in-place edits:

1. Write the script with the Write tool to
   `tools\patches\<BUG-id or slug>.py` (e.g. `tools\patches\BUG-004_media_on_tab_switch.py`).
2. The script must:
   - target explicit relative paths (handle spaces: `Path("Bug Tracker.md")`);
   - replace exact **anchor** strings and **assert the match count** for each
     (abort with a non-zero exit and write nothing if any count is wrong);
   - be **idempotent** — detect an already-applied patch and exit cleanly;
   - read/write UTF-8 and preserve the file's existing newline style;
   - write to a temp file then `os.replace()` for an atomic swap;
   - print a short summary of files and hunks changed.
3. Run it: `python "tools\patches\BUG-004_media_on_tab_switch.py"`.
4. Review `git diff` before testing; run the verification set.
5. Commit the patch script together with the fix it applied.

Write is fine for brand-new files. The Edit tool is acceptable for small
documentation updates (README, Bug Tracker, HANDOFF entries).

## Windows / shell

- Owner-facing commands are **PowerShell**, copy-paste ready, no admin, no WSL.
- Quote every path that may contain spaces: `git add -- "Bug Tracker.md"`.
- If the Claude Code session itself runs Bash (Git Bash), that is an
  implementation detail — what goes in docs and reports is still PowerShell.
- If Windows GUI execution isn't available to you, say so. Mark manual checks
  **NOT RUN**, never PASS.

## Git habits

- Stage named files only. No `git add -A` / `git add .` in a dirty tree.
- Focused milestone commits (`feat: …`, `fix: BUG-00N …`, `docs: …`), each with
  its docs and regressions. Commit as you go, not once at the end.
- Never push, amend published history, rebase, `reset --hard`, `clean -fd`,
  or force anything without explicit owner authorization.
- **Rollback is a phase, not a failure.** If a change regresses, undo it with
  `git revert <hash>` (a new commit), log it in `Bug Tracker.md`, and note it
  in `HANDOFF.md`. Horizon Shield's last-known-good filter data follows the
  same philosophy.

## Pitfalls specific to Claude

- **Your package knowledge is stale.** Before installing Electron or
  `@ghostery/adblocker-electron`, check current versions with `npm view <pkg>`
  and read upstream docs (WebFetch). Pin what actually resolved in the
  lockfile; never type version numbers from memory.
- **Single `webRequest` listener per event.** Before adding any
  `onBeforeRequest` / `onHeadersReceived` / etc., Grep for existing
  registrations. One policy-pipeline module owns them; diagnostics and header
  logic plug into it. Add a test proving the blocker still fires.
- **Never fabricate results.** Report exact commands and outcomes as automated
  PASS, manual PASS, NOT RUN, or BLOCKED.
- **Audio is King.** Any change touching tab lifecycle, settings apply, list
  reload, or theme must be checked against active playback.
- Don't weaken `contextIsolation`, `sandbox`, `webSecurity`, or TLS to make a
  test fixture pass.

## YouTube ad regression routine

- Layer 1 runs in every `npm run test:unit` (`test/unit/youtube-coverage.test.ts`).
  A failure names the YouTube case a list update lost. Treat it as a filter gap,
  never as a reason to edit the case table to match a weaker list.
- Layer 2 is on demand only:
  `powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\canary\Invoke-YouTubeCanary.ps1"`.
  Run it before a release, after filter-list updates and in the test step of every
  Electron runtime upgrade. It opens a visible muted window: warn the owner first.
- The video list (`tools\canary\youtube-videos.txt`) is owner-gated. Never add,
  replace or approve videos without the owner.
- Label each recorded run automated, manual or owner-confirmed. INCONCLUSIVE is
  never PASS, and PASS means "no ad seen in N plays", never "all ads blocked".
- On FAIL, the script updates lists into the throwaway profile and reruns once.
  A repeated FAIL becomes a Bug Tracker entry classified filter gap / upstream
  unless the evidence shows our code, with the redacted JSON and screenshot.
  Never weaken Shield or add a broad exception to make it pass.

## Phase 0 — Foundation (greenfield start)

1. Create the project folder; `git init` inside it only.
2. Set and verify the local identity from `AGENTS.md` owner rule 3.
3. Add `.gitignore` (node_modules, out/dist, installers, logs, any local
   profile/test-profile dirs, `.git`-adjacent scratch).
4. Create `README.md`, `Bug Tracker.md` (open-bug summary, next free ID
   `BUG-001`), `HANDOFF.md`, `docs/ARCHITECTURE.md`. Keep this `CLAUDE.md`.
5. Place the icon at `assets\icons\void-horizon.ico` and commit it.
6. Architecture spike (TypeScript + current stable Electron + WebContentsView +
   Ghostery engine): isolated remote content, first-request blocking verified
   against a local multi-origin fixture server, cosmetics, multiple tabs,
   private session, popups, media. Record real capabilities and gaps in
   `docs/ARCHITECTURE.md`.

**Exit evidence:** a cold-loaded blocked request never reaches the fixture
server; allowed content loads; untrusted page has no Node/IPC access; docs
updated; commit made; handoff written.

## Project icon

`assets\icons\void-horizon.ico` — multi-resolution (16, 20, 24, 32, 40, 48,
64, 96, 128, 256 px). Obsidian tile, emerald→cyan horizon arc, dawn flare.
Consumed by: the `BrowserWindow` icon, the packager's Windows `icon` setting,
and the desktop shortcut. Do not replace or regenerate it without the owner's
approval; document in `README.md` where it is used.

## Claude approval gate

A milestone isn't done until all of these hold:

- [ ] Typecheck, lint, relevant tests, and build run — results recorded honestly.
- [ ] `git diff` reviewed for stray changes, secrets, profiles, or logs.
- [ ] Security posture unchanged or improved (isolation flags, IPC validation,
      permission defaults, Shield attached before navigation).
- [ ] No inactive toggle presented as protection; no invented numbers.
- [ ] `README.md`, `Bug Tracker.md`, `HANDOFF.md` updated.
- [ ] Focused local commit made (or the real blocker reported).

End each session with a concise report: delivered behavior, validation,
commits, remaining material limits, and the next recommended step.
