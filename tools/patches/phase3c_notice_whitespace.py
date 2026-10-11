"""Keep exact license wording while normalizing whitespace for Git's staged check."""
from patchlib import apply
apply('phase3c_notice_whitespace', [
('tools/import_notices.py', "'verbatim from those installed package licenses; keep them with redistributed assets.',", "'from those installed package licenses (trailing whitespace normalized); keep them with redistributed assets.',"),
('tools/import_notices.py', "(directory / 'LICENSE').read_text(encoding='utf-8').strip()", "'\\n'.join(line.rstrip() for line in (directory / 'LICENSE').read_text(encoding='utf-8').splitlines()).strip()"),
])
