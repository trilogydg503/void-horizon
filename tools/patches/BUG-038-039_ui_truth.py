"""BUG-038/BUG-039: trusted UI text and controls reflect the actual state.

BUG-038: the new-tab Shield notice names each active list with its real origin and
offers list checks only where the window has them.
BUG-039: a refused command re-renders the last authoritative state, then reports
the failure, so no control keeps an unapplied choice.
"""
from patchlib import apply

apply('BUG-038/039 UI truth', [
('src/ui/browser.ts',
 "  catch { element('message').textContent = 'Browser command failed.'; }",
 "  // A refused command changed nothing: restore every control from the last real state.\n"
 "  catch { if (current) render(current); element('message').textContent = 'Browser command failed.'; }"),
('src/ui/browser.ts',
 "  const dates = [...new Set(shield.lists.map((list) => dated(list.version)))].join(', ');\n", ''),
('src/ui/browser.ts',
 "    ? `Development preview. Horizon Shield blocks ads and trackers with the bundled ${names} lists (dated ${dates}). Check lists manually or enable automatic daily checks in the Shield panel. Use the Horizon Shield button to turn it off for one site.`",
 "    ? `Development preview. Horizon Shield blocks ads and trackers with ${shield.lists.map((list) => `${list.title} ${dated(list.version)} (${list.origin === 'downloaded' ? 'downloaded' : 'bundled'})`).join(', ')}. ${state.lists\n"
 "      ? 'Check lists manually or enable automatic daily checks in the Shield panel.'\n"
 "      : 'This window keeps the lists that were active when it opened; list checks are in the normal window.'} Use the Horizon Shield button to turn it off for one site.`"),
])
