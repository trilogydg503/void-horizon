"""Shared anchor-patch helper for scripts in tools/patches (see CLAUDE.md).

Each hunk is (relative path, old anchor, new text). Every anchor must occur
exactly once. A hunk whose new text is already present (and whose anchor is
gone, unless the anchor is part of the new text) counts as applied, so reruns
are no-ops. All hunks are validated before anything is written; each file is
written to a temporary file and swapped in with os.replace(). UTF-8 and the
file's existing newline style are preserved.
"""
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def already_applied(name, markers):
    """Exit 0 when every (relative path, marker) is present: later patches extended this one."""
    for relative, marker in markers:
        if marker not in (ROOT / relative).read_bytes().decode('utf-8'):
            return
    print(f'{name}: already present (extended by later patches); nothing written')
    sys.exit(0)


def apply(name, hunks):
    files = {}
    applied = 0
    skipped = 0
    for relative, old, new in hunks:
        path = ROOT / relative
        if path not in files:
            raw = path.read_bytes()
            newline = '\r\n' if b'\r\n' in raw else '\n'
            files[path] = {'text': raw.decode('utf-8').replace('\r\n', '\n'), 'newline': newline, 'hunks': 0}
        entry = files[path]
        text = entry['text']
        if new in text and (old not in text or old in new):
            skipped += 1
            continue
        count = text.count(old)
        if count != 1:
            print(f'{name}: ABORT, nothing written. {relative}: anchor found {count} times:', file=sys.stderr)
            print('  ' + old.splitlines()[0][:100], file=sys.stderr)
            sys.exit(1)
        entry['text'] = text.replace(old, new)
        entry['hunks'] += 1
        applied += 1
    for path, entry in files.items():
        if entry['hunks'] == 0:
            continue
        temporary = path.with_name(path.name + '.patch-tmp')
        temporary.write_bytes(entry['text'].replace('\n', entry['newline']).encode('utf-8'))
        os.replace(temporary, path)
        print(f"  {path.relative_to(ROOT).as_posix()}: {entry['hunks']} hunk(s)")
    print(f'{name}: {applied} hunk(s) applied, {skipped} already present')
