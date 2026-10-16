"""Record fixed native component control state when validating print readiness."""
from patchlib import apply

apply('BUG-075 native PDF control probe', [
    ('test/pdf-popups/run.ts',
     "      await component.executeJavaScript(`(() => {\n        window.__prints = 0;",
     """      console.log('PDF control state', await component.executeJavaScript(`(() => {
        const viewer = document.querySelector('pdf-viewer');
        const toolbar = viewer?.shadowRoot?.querySelector('viewer-toolbar');
        const print = toolbar?.shadowRoot?.querySelector('#print');
        return { print: !!print, disabled: print?.disabled, hidden: print?.hidden, printingEnabled: viewer?.printingEnabled_, load: viewer?.loadProgress_ };
      })()`));
      await component.executeJavaScript(`(() => {
        window.__prints = 0;"""),
])
