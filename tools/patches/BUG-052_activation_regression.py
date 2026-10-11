"""BUG-052 red stage: prove focus-ring checks depend on OS window activation.

Adds a regression that activates a second window while panel focus is held,
records activation state in the BUG-041/BUG-052 diagnostics, and asserts the
website view never takes focus from the panel (OS-independent product check).
Acceptance of the existing ring/geometry assertions is unchanged.
"""
from patchlib import apply

RUN = 'test/accessibility/run.ts'

apply('BUG-052 activation regression', [
    (RUN, "import { app, dialog, type WebContents } from 'electron';",
     "import { app, BrowserWindow, dialog, type WebContents } from 'electron';"),
    (RUN, '''          const focus = await evaluate<{ ok: boolean }>(ui, `(() => {const e=document.activeElement,r=e.getBoundingClientRect(),o=getComputedStyle(e).outlineStyle;return {ok:r.top>=126&&r.bottom<=innerHeight&&o!=='none',id:e.id||e.tagName,top:Math.round(r.top),bottom:Math.round(r.bottom),viewport:innerHeight,outline:o}})()`);
          assert.equal(focus.ok, true, `focused control ${index} has a visible ring and scrolls into view (BUG-041 ${JSON.stringify(focus)})`);''',
     '''          const focus = await evaluate<{ ok: boolean }>(ui, `(() => {const e=document.activeElement,r=e.getBoundingClientRect(),o=getComputedStyle(e).outlineStyle;return {ok:r.top>=126&&r.bottom<=innerHeight&&o!=='none',id:e.id||e.tagName,top:Math.round(r.top),bottom:Math.round(r.bottom),viewport:innerHeight,outline:o,focusVisible:e.matches(':focus-visible'),hasFocus:document.hasFocus()}})()`);
          const activation = { windowFocused: shell.window.isFocused(), uiFocused: ui.isFocused(), websiteFocused: tab.contents.isFocused() };
          assert.equal(focus.ok, true, `focused control ${index} has a visible ring and scrolls into view (BUG-041 ${JSON.stringify({ ...focus, ...activation })})`);
          assert.equal(activation.websiteFocused, false, `website view took focus from panel control ${index}`);'''),
    (RUN, '''          connected: e.isConnected, panelTop: p.top, panelBottom: p.bottom, scrollTop: panel.scrollTop };
      })()`);
      assert.equal(focusAfterBlock.ok, true, `focus after Block is visible (BUG-052 ${JSON.stringify(focusAfterBlock)})`);''',
     '''          connected: e.isConnected, panelTop: p.top, panelBottom: p.bottom, scrollTop: panel.scrollTop,
          focusVisible: e.matches(':focus-visible'), hasFocus: document.hasFocus() };
      })()`);
      const activation = { windowFocused: shell.window.isFocused(), uiFocused: ui.isFocused(), websiteFocused: tab.contents.isFocused() };
      assert.equal(focusAfterBlock.ok, true, `focus after Block is visible (BUG-052 ${JSON.stringify({ ...focusAfterBlock, ...activation })})`);
      assert.equal(activation.websiteFocused, false, 'website view took focus from the panel after Block');'''),
    (RUN, '''      await evaluate(ui, "document.getElementById('site-permissions').open=false");
    });
''',
     '''      await evaluate(ui, "document.getElementById('site-permissions').open=false");
    });
    await check('BUG-052: panel focus rings stay measurable while another window is active', async () => {
      // Windows may activate another window at any moment of an unattended run. Chromium then
      // correctly stops matching :focus/:focus-visible in the inactive window, so ring checks
      // must not depend on desktop activation. The website-view checks above stay OS-independent.
      const other = new BrowserWindow({ width: 320, height: 200, show: false, title: 'Accessibility activation fixture' });
      try {
        await command({ action: 'shield-panel', open: true }); await key(ui, 'Tab');
        other.show(); other.focus();
        await wait(() => !shell.window.isFocused());
        const ring = await evaluate<{ ok: boolean }>(ui, `(() => {
          const e = document.activeElement, panel = document.getElementById('shield-panel'), outline = getComputedStyle(e).outlineStyle;
          return { ok: panel.contains(e) && e !== panel && outline !== 'none', id: e.id || e.tagName, outline, hasFocus: document.hasFocus() };
        })()`);
        assert.equal(ring.ok, true, `panel ring depends on OS window activation ${JSON.stringify(ring)}`);
        assert.equal(tab.contents.isFocused(), false);
      } finally {
        try { shell.window.focus(); await wait(() => shell.window.isFocused()); } finally { other.destroy(); }
        await command({ action: 'shield-panel', open: false });
      }
    });
'''),
])
