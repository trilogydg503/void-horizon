"""Refresh exact license notices for the pinned bookmark-import dependency closure."""
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PACKAGES = ('htmlparser2', 'domhandler', 'domutils', 'dom-serializer', 'domelementtype', 'entities')
lock = json.loads((ROOT / 'package-lock.json').read_text(encoding='utf-8'))['packages']
sections = ['# Bookmark import dependency notices', '',
    'Phase 3c uses htmlparser2 only for inert HTML tokenization and entity decoding.',
    'No DOM construction, renderer resources or downloaded code are used by import.',
    'Versions below are resolved in `package-lock.json`. These notices are copied',
    'from those installed package licenses (trailing whitespace normalized); keep them with redistributed assets.',
    'Refresh after a reviewed dependency update: `python tools/import_notices.py`.', '']
for name in PACKAGES:
    directory = ROOT / 'node_modules' / name
    installed = json.loads((directory / 'package.json').read_text(encoding='utf-8'))
    pinned = lock[f'node_modules/{name}']
    if installed['version'] != pinned['version']:
        raise RuntimeError(f'{name}: installed version differs from lockfile')
    repository = installed.get('repository', '')
    repo = repository.get('url', '') if isinstance(repository, dict) else repository
    repo = repo.removeprefix('git+').removeprefix('git://').removesuffix('.git')
    if not repo.startswith('https://'):
        repo = 'https://' + repo
    sections += [f"## {name} {pinned['version']} — {pinned['license']}", '',
                 f'[Upstream source]({repo})', '', '```text',
                 '\n'.join(line.rstrip() for line in (directory / 'LICENSE').read_text(encoding='utf-8').splitlines()).strip(), '```', '']
output = ('\n'.join(sections)).encode('utf-8')
target = ROOT / 'docs' / 'BOOKMARK_IMPORT_NOTICES.md'
if target.exists() and target.read_bytes() == output:
    print('Bookmark import notices already current.')
else:
    temporary = target.with_name(target.name + '.tmp')
    temporary.write_bytes(output)
    os.replace(temporary, target)
    print(f'Wrote six pinned package notices to {target.relative_to(ROOT)}.')
