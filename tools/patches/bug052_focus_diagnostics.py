"""Keep the visibility gate unchanged but identify the control/geometry on recurrence."""
from patchlib import apply

apply('BUG-052 focus diagnostics', [
    ('test/accessibility/run.ts', '''      assert.equal(await evaluate(ui, "(() => {const r=document.activeElement.getBoundingClientRect();return r.top>=126&&r.bottom<=innerHeight&&getComputedStyle(document.activeElement).outlineStyle!=='none'})()"), true, 'focus after Block is visible');''', '''      const focusAfterBlock = await evaluate<{ ok: boolean }>(ui, `(() => {
        const e = document.activeElement, r = e.getBoundingClientRect(), outline = getComputedStyle(e).outlineStyle;
        const panel = document.getElementById('shield-panel'), p = panel.getBoundingClientRect();
        return { ok: r.top >= 126 && r.bottom <= innerHeight && outline !== 'none',
          id: e.id || e.tagName, top: r.top, bottom: r.bottom, viewport: innerHeight, outline,
          connected: e.isConnected, panelTop: p.top, panelBottom: p.bottom, scrollTop: panel.scrollTop };
      })()`);
      assert.equal(focusAfterBlock.ok, true, `focus after Block is visible (BUG-052 ${JSON.stringify(focusAfterBlock)})`);'''),
])
