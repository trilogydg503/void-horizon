"""Keep the audit probe runnable after the first fix; retain unfixed reproductions."""
from patchlib import apply

apply('BUG-048 audit probe', [
    ('tools/audit-2026-10-11.mjs', ' * Exit 0 means these known defects reproduced, NOT that their acceptance gates passed.', ' * Outcomes are explicit: PASS for repaired behavior, REPRODUCED for outstanding defects.'),
    ('tools/audit-2026-10-11.mjs', "  assert.equal(choice.replace, true);\n  placeDownload(source, choice.folder, choice.name, choice.replace);\n  assert.equal(fs.readFileSync(victim, 'utf8'), 'new fixture download');", "  assert.equal(choice.replace, false);\n  const placed = placeDownload(source, choice.folder, choice.name, choice.replace);\n  assert.equal(fs.readFileSync(victim, 'utf8'), 'existing unrelated fixture');\n  assert.equal(fs.readFileSync(placed.path, 'utf8'), 'new fixture download');"),
    ('tools/audit-2026-10-11.mjs', "results.push({ bug: 'BUG-048', outcome: 'REPRODUCED'", "results.push({ bug: 'BUG-048', outcome: 'PASS'"),
    ('tools/audit-2026-10-11.mjs', 'unrelatedFileOverwritten: true', 'unrelatedFileOverwritten: false'),
    ('tools/audit-2026-10-11.mjs', "const report = { sourceHead: '4601e9c', fixture, results };", "const report = { baselineHead: '4601e9c', checked: 'current compiled source', fixture, results };"),
])
