"""Make the in-memory clipboard seam include availability without touching OS data."""
from patchlib import already_applied, apply

already_applied('BUG-100 isolated clipboard availability', [
    ('test/text-editing/checks.ts', '(_menuEvent: Electron.Event, params: ContextMenuParams)'),
    ('test/text-editing/checks.ts', 'BUG-100: simulated clipboard availability controls Paste'),
    ('test/packaged/run.ts', 'assert.equal(native.passed, 54);'),
])

apply('BUG-100 isolated clipboard availability', [
    ('test/text-editing/checks.ts', 'app, type Input,', 'app, type ContextMenuParams, type Input,'),
    ('test/packaged/run.ts', 'assert.equal(native.passed, 53);', 'assert.equal(native.passed, 54);'),
    ('test/text-editing/checks.ts',
     '/** Actual native input/context flags; only the clipboard/edit and menu actions are replaced. */',
     '/** Native focus/editability/input flags; clipboard contents/availability and menu actions are simulated. */'),
    ('test/text-editing/checks.ts',
     '  const pageOwnsKeys = new WeakSet<WebContents>();',
     '  let clipboardAvailable = true; // Includes an available text format whose value is empty.\n  const pageOwnsKeys = new WeakSet<WebContents>();'),
    ('test/text-editing/checks.ts',
     "  const safety = (_event: Electron.Event, contents: WebContents): void => {\n",
     """  const safety = (_event: Electron.Event, contents: WebContents): void => {
    // Chromium's canPaste otherwise consults the owner's unrelated real clipboard.
    // Only this availability flag is controlled for this fixture; native isEditable,
    // frame/focus/ownership and every other editing flag remain untouched.
    contents.prependListener('context-menu', (_menuEvent, params) => {
      console.log('CHECK [fixture paste availability]', params.isEditable, params.editFlags.canPaste, clipboardAvailable);
      params.editFlags.canPaste = params.isEditable && clipboardAvailable;
    });
"""),
    ('test/text-editing/checks.ts',
     "    await menu(page.contents); await click('Copy'); assert.equal(clipboard, text);",
     """    clipboardAvailable = false;
    await menu(page.contents);
    for (const label of ['Paste', 'Paste as plain text']) assert.equal(shown!.items.find((item) => item.label === label)?.enabled, false);
    clipboardAvailable = true;
    pass('BUG-100: simulated clipboard availability controls Paste without reading or changing the OS clipboard');
    await menu(page.contents); await click('Copy'); assert.equal(clipboard, text);
"""),
    ('test/text-editing/checks.ts',
     "contents.prependListener('context-menu', (_menuEvent, params) => {",
     "contents.prependListener('context-menu', (_menuEvent: Electron.Event, params: ContextMenuParams) => {"),
])
