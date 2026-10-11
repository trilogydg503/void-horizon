"""BUG-045: the Shield button's protection state never truncates in narrow windows.

The label is split into a state span (On / Strict / Off / OFF) and a detail span (lists
or site). The full text, tooltip and accessible name are unchanged. At 800 CSS px or
less only the detail is dropped; the state keeps its full width.
"""
from patchlib import apply

apply('BUG-045 Shield state label', [
    ('src/ui/browser.ts',
     "  label.textContent = !protecting ? 'Horizon Shield · OFF · filter lists failed to load'\n"
     "    : siteOff ? `Horizon Shield · Off for ${site}` : shield.mode === 'strict' ? 'Horizon Shield · Strict' : `Horizon Shield · On · ${names}`;\n",
     "  // The state never truncates; narrow windows drop only the list or site detail (BUG-045).\n"
     "  const [stateLabel, detailLabel] = !protecting ? ['Horizon Shield · OFF', ' · filter lists failed to load']\n"
     "    : siteOff ? ['Horizon Shield · Off', ` for ${site}`] : shield.mode === 'strict' ? ['Horizon Shield · Strict', ''] : ['Horizon Shield · On', ` · ${names}`];\n"
     "  if (label.textContent !== stateLabel + detailLabel) {\n"
     "    const stateText = document.createElement('span'); stateText.className = 'shield-state'; stateText.textContent = stateLabel;\n"
     "    const detailText = document.createElement('span'); detailText.className = 'shield-detail'; detailText.textContent = detailLabel;\n"
     "    label.replaceChildren(stateText, detailText);\n"
     "  }\n"),
    ('src/ui/browser.css',
     '.status .shield{max-width:120px;min-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex-shrink:1}',
     '.status .shield{white-space:nowrap;flex-shrink:0}.status .shield .shield-detail{display:none}'),
])
