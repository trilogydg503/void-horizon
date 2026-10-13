"""Exact-anchor, atomic, idempotent edits for the disposable startup probe."""
from pathlib import Path
import os

ROOT = Path(__file__).resolve().parents[2]
PATCHES = [
    ("package.json", '    "test:instance": "node out/test/instance/run.js",',
     '    "test:instance": "node out/test/instance/run.js",\n    "probe:startup-cache": "node out/test/startup-cache/run.js",'),
    ("test/startup-cache/run.ts", 'text = text.split(source!).join(replacement!);',
     'text = text.split(source!).join(replacement);'),
    ("test/startup-cache/run.ts", 'redact(String(error))',
     "redact(error instanceof Error ? error.message : 'Unknown probe failure')"),
]


def main():
    planned = {}
    applied = 0
    for relative, before, after in PATCHES:
        target = ROOT / relative
        original = target.read_bytes()
        newline = "\r\n" if b"\r\n" in original else "\n"
        text = planned.get(target, original.decode("utf-8").replace("\r\n", "\n"))
        if text.count(after) == 1:
            continue
        assert text.count(before) == 1, f"{relative}: expected one anchor"
        planned[target] = text.replace(before, after)
        applied += 1
    for target, text in planned.items():
        original = target.read_bytes()
        newline = "\r\n" if b"\r\n" in original else "\n"
        temporary = target.with_name(target.name + ".patch-tmp")
        temporary.write_bytes(text.replace("\n", newline).encode("utf-8"))
        os.replace(temporary, target)
    print(f"Startup probe patch: {len(planned)} files, {applied} hunks changed")


if __name__ == "__main__":
    main()
