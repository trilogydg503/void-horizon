"""BUG-159: wire the live-MP3 Electron Fiddle check into npm test, the open-bug gates and the release steps.

New files (written separately): test/live-mp3/run.ts and test/live-mp3/fiddle/*.
This script edits existing files only. Each anchor must match exactly once; if any does not, nothing is written.
Idempotent: a second run reports 0 hunks.
"""
from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

FIDDLE_LINT = """  {
    files: ['**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    // BUG-159 Electron Fiddle: plain JavaScript, kept runnable in Electron Fiddle exactly as filed upstream.
    files: ['test/live-mp3/fiddle/**/*.js'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      sourceType: 'commonjs',
      globals: {
        require: 'readonly', process: 'readonly', __dirname: 'readonly', console: 'readonly', Buffer: 'readonly',
        setInterval: 'readonly', clearInterval: 'readonly', setTimeout: 'readonly',
        document: 'readonly', location: 'readonly', performance: 'readonly', URLSearchParams: 'readonly',
      },
    },
    rules: {
      ...tseslint.configs.disableTypeChecked.rules,
      '@typescript-eslint/no-require-imports': 'off', // a Fiddle's main.js is CommonJS
    },
  },
);"""

RELEASE_STEP = """  [YOUTUBE-CANARY.md](YOUTUBE-CANARY.md).
- **BUG-159 live-MP3 gate (blocks the upgrade):** `npm run test:live-mp3` must PASS on the new runtime. It is
  part of `npm test` and the open-bug gates. To try a candidate Electron before bumping the pin:
  `npm run build; npm run test:live-mp3 -- --electron="C:\\path\\to\\candidate\\electron.exe"`. A FAIL means
  that runtime carries the upstream Chromium 161 live-MP3 start delay
  ([electron/electron#56431](https://github.com/electron/electron/issues/56431)): live radio would wait about a
  minute, so keep the current runtime.
- Run an online `npm audit`"""

# (file, old, new, marker proving the hunk is applied)
HUNKS = [
    ("package.json",
     '    "test:media": "electron out/test/media/run.js",\n',
     '    "test:media": "electron out/test/media/run.js",\n    "test:live-mp3": "node out/test/live-mp3/run.js",\n',
     '"test:live-mp3": "node out/test/live-mp3/run.js"'),
    ("package.json",
     "npm run test:media && npm run test:appearance",
     "npm run test:media && npm run test:live-mp3 && npm run test:appearance",
     "npm run test:media && npm run test:live-mp3 && npm run test:appearance"),
    ("test/open-bugs/plan.ts",
     "    gate('fullscreen-denial', ['BUG-021'], 'electron', 'media/run', [], /Media summary: 13 PASS/),\n",
     "    gate('fullscreen-denial', ['BUG-021'], 'electron', 'media/run', [], /Media summary: 13 PASS/),\n"
     "    gate('live-mp3', ['BUG-159'], 'node', 'live-mp3/run', [], /Live MP3 summary: 3 PASS/, 90000),\n",
     "gate('live-mp3', ['BUG-159']"),
    ("test/open-bugs/plan.ts",
     "verified October 23; packaged exclusion remains guarded. Advisory status must be refreshed during maintenance.' },\n] as const;",
     "verified October 23; packaged exclusion remains guarded. Advisory status must be refreshed during maintenance.' },\n"
     "  { bug: 'BUG-159', status: 'BLOCKED', reason: 'Upstream Chromium 161 live-MP3 start delay (electron/electron#56431, crbug 599011115). The gate passes on the pinned runtime and fails a runtime that carries it, which blocks that Electron upgrade.' },\n"
     "] as const;",
     "{ bug: 'BUG-159', status: 'BLOCKED'"),
    ("test/unit/open-bug-gates.test.ts",
     "'BUG-065', 'BUG-071', 'BUG-083']) {",
     "'BUG-065', 'BUG-071', 'BUG-083', 'BUG-159']) {",
     "'BUG-083', 'BUG-159']) {"),
    ("eslint.config.mjs",
     "  {\n    files: ['**/*.mjs'],\n    ...tseslint.configs.disableTypeChecked,\n  },\n);",
     FIDDLE_LINT,
     "files: ['test/live-mp3/fiddle/**/*.js']"),
    ("docs/RELEASE.md",
     "  [YOUTUBE-CANARY.md](YOUTUBE-CANARY.md).\n- Run an online `npm audit`",
     RELEASE_STEP,
     "**BUG-159 live-MP3 gate (blocks the upgrade):**"),
]


def main() -> int:
    texts: dict[str, str] = {}
    newlines: dict[str, str] = {}
    for rel in dict.fromkeys(h[0] for h in HUNKS):
        raw = (ROOT / rel).read_bytes().decode("utf-8")
        newlines[rel] = "\r\n" if "\r\n" in raw else "\n"
        texts[rel] = raw.replace("\r\n", "\n")

    applied = [h for h in HUNKS if h[3] in texts[h[0]]]
    if len(applied) == len(HUNKS):
        print("BUG-159 live-MP3 gate: already applied (0 hunks).")
        return 0
    if applied:
        print("ABORT: partially applied:", ", ".join(f"{h[0]} [{h[3][:40]}]" for h in applied), file=sys.stderr)
        return 1

    for rel, old, new, _marker in HUNKS:
        count = texts[rel].count(old)
        if count != 1:
            print(f"ABORT: {rel}: anchor matched {count} times, expected 1: {old[:70]!r}", file=sys.stderr)
            return 1
        texts[rel] = texts[rel].replace(old, new, 1)

    for rel, text in texts.items():
        target = ROOT / rel
        fd, tmp = tempfile.mkstemp(dir=target.parent, prefix=target.name + ".", suffix=".tmp")
        with os.fdopen(fd, "w", encoding="utf-8", newline="") as handle:
            handle.write(text.replace("\n", newlines[rel]))
        os.replace(tmp, target)
        hunks = sum(1 for h in HUNKS if h[0] == rel)
        print(f"patched {rel}: {hunks} hunk(s)")
    print(f"BUG-159 live-MP3 gate: {len(HUNKS)} hunks in {len(texts)} files.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
