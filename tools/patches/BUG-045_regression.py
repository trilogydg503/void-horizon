"""BUG-045 regression: at the minimum window width the Shield state word stays visible.

A text Range measures the laid-out glyphs up to and including "On". If the button's text
overflows, Chromium needs room for an ellipsis after the visible glyphs, so the state is
readable only when it ends at least one ellipsis width before the content edge.
"""
from patchlib import apply

ANCHOR = "    await check('an already-open Shield panel follows a large-to-small resize', async () => {\n"

CHECK = r'''    await check('BUG-045: the Shield button keeps its protection state readable at minimum width', async () => {
      await command({ action: 'shield-panel', open: false }); shell.window.setContentSize(640, 400); await delay(120);
      const state = await evaluate<{ ok: boolean }>(ui, `(() => {
        const b = document.getElementById('shield'), s = getComputedStyle(b), box = b.getBoundingClientRect();
        const limit = Math.min(innerWidth, box.right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth));
        const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let node, end = -1;
        while ((node = walker.nextNode())) { end = node.data.indexOf('· On'); if (end >= 0) break; }
        if (!node) return { ok: false, text: b.textContent };
        const range = document.createRange(); range.setStart(node, 0); range.setEnd(node, end + 4);
        const right = range.getBoundingClientRect().right;
        const probe = document.createElement('span'); probe.textContent = '…'; b.append(probe);
        const ellipsis = probe.getBoundingClientRect().width; probe.remove();
        const overflows = b.scrollWidth > b.clientWidth;
        const ok = right <= limit + 0.5 && (!overflows || right + ellipsis <= limit + 0.5);
        return { ok, right: Math.round(right), limit: Math.round(limit), ellipsis: Math.round(ellipsis), overflows, text: b.textContent };
      })()`);
      assert.equal(state.ok, true, `state text is cut off: ${JSON.stringify(state)}`);
    });
'''

apply('BUG-045 regression', [
    ('test/accessibility/run.ts', ANCHOR, CHECK + ANCHOR),
])
