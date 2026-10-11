"""BUG-041: make the intermittent panel focus-geometry failure attributable.

The accessibility check failed once inside the full `npm test` chain and never in 10
standalone runs. The assertion did not say which control failed or why. Report the
control index, id, rectangle, viewport height and outline style; the check is unchanged.
"""
from patchlib import apply

apply('BUG-041 focus diagnostics', [
('test/accessibility/run.ts',
 "          assert.equal(await evaluate(ui, `(() => {const r=document.activeElement.getBoundingClientRect();return r.top>=126&&r.bottom<=innerHeight&&getComputedStyle(document.activeElement).outlineStyle!=='none'})()`), true, 'focused control has a visible ring and scrolls into view');",
 "          const focus = await evaluate<{ ok: boolean }>(ui, `(() => {const e=document.activeElement,r=e.getBoundingClientRect(),o=getComputedStyle(e).outlineStyle;return {ok:r.top>=126&&r.bottom<=innerHeight&&o!=='none',id:e.id||e.tagName,top:Math.round(r.top),bottom:Math.round(r.bottom),viewport:innerHeight,outline:o}})()`);\n"
 "          assert.equal(focus.ok, true, `focused control ${index} has a visible ring and scrolls into view (BUG-041 ${JSON.stringify(focus)})`);"),
])
