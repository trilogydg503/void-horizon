"""U3 (docs/UPDATES.md): the About panel joins the accessibility panel checks (17 -> 18 per scale)."""
from patchlib import apply

PAGE_TOOLS = "    ['page-tools', 'page-tools-panel', 'page-tools-panel'],\n"

apply('Updates U3 About accessibility', [
    ('test/accessibility/run.ts', PAGE_TOOLS, PAGE_TOOLS + "    ['about', 'about-panel', 'about-panel'],\n"),
    ('test/accessibility/run.ts',
     "node.name?.value === (trigger === 'shield' ? 'Horizon Shield' : trigger === 'page-tools' ? 'Find / Zoom' :",
     "node.name?.value === (trigger === 'shield' ? 'Horizon Shield' : trigger === 'page-tools' ? 'Find / Zoom' : trigger === 'about' ? 'About VOID HORIZON' :"),
    ('test/open-bugs/plan.ts', '/Accessibility 1: 17 PASS, 0 FAIL/', '/Accessibility 1: 18 PASS, 0 FAIL/'),
])
