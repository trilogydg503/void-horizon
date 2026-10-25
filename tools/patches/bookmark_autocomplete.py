"""Owner-requested local bookmark inline completion, 2026-10-25."""
from patchlib import apply

apply('Bookmark inline completion', [
    ('src/shared/browser.ts',
     "export const STATE_CHANNEL = 'horizon:state';",
     "export const STATE_CHANNEL = 'horizon:state';\nexport const COMPLETION_CHANNEL = 'horizon:complete-address';\nexport interface AddressCompletion { text: string; url: string }"),
    ('src/shared/browser.ts',
     'export interface BrowserBridge {\n  command(command: BrowserCommand): Promise<BrowserState>;',
     'export interface BrowserBridge {\n  /** Local saved-bookmark lookup; private windows return null. */\n  completeAddress(input: string): Promise<AddressCompletion | null>;\n  command(command: BrowserCommand): Promise<BrowserState>;'),
    ('src/main/ui-preload.ts',
     'const bridge: BrowserBridge = {',
     "const bridge: BrowserBridge = {\n  completeAddress: (input) => ipcRenderer.invoke('horizon:complete-address', input) as ReturnType<BrowserBridge['completeAddress']>,"),
    ('src/main/ui-ipc.ts',
     'import { COMMAND_CHANNEL, UI_URL, parseCommand, type BrowserCommand, type BrowserState }',
     'import { COMMAND_CHANNEL, COMPLETION_CHANNEL, UI_URL, parseCommand, type AddressCompletion, type BrowserCommand, type BrowserState }'),
    ('src/main/ui-ipc.ts',
     'const owners = new Map<WebContents, (command: BrowserCommand) => Promise<BrowserState>>();',
     'const owners = new Map<WebContents, { command: (command: BrowserCommand) => Promise<BrowserState>; complete: (input: string) => AddressCompletion | null }>();'),
    ('src/main/ui-ipc.ts',
     'export function registerUiOwner(contents: WebContents, handler: (command: BrowserCommand) => Promise<BrowserState>): () => void {',
     'export function registerUiOwner(contents: WebContents, handler: (command: BrowserCommand) => Promise<BrowserState>, complete: (input: string) => AddressCompletion | null = () => null): () => void {'),
    ('src/main/ui-ipc.ts',
     'return owners.get(event.sender)!(parseCommand(payload));',
     'return owners.get(event.sender)!.command(parseCommand(payload));'),
    ('src/main/ui-ipc.ts',
     '    installed = true;',
     "    ipcMain.handle(COMPLETION_CHANNEL, (event, input: unknown) => {\n      if (!trustedUiSender(event)) throw new Error('Untrusted address completion sender');\n      if (typeof input !== 'string' || input.length > 2048 || /[\\p{Cc}\\p{Cf}]/u.test(input)) throw new Error('Invalid address completion input');\n      return owners.get(event.sender)!.complete(input);\n    });\n    installed = true;"),
    ('src/main/ui-ipc.ts', '  owners.set(contents, handler);', '  owners.set(contents, { command: handler, complete });'),
    ('src/main/browser-shell.ts',
     "import { resolveAddress } from './address';",
     "import { resolveAddress } from './address';\nimport { completeBookmark } from './bookmark-completion';"),
    ('src/main/browser-shell.ts',
     '    this.unregister = registerUiOwner(this.ui.webContents, (command) => this.command(command));',
     '    this.unregister = registerUiOwner(this.ui.webContents, (command) => this.command(command),\n      (input) => this.library ? completeBookmark(input, this.library.bookmarks.list().map((item) => item.url)) : null);'),
    ('src/ui/browser.ts',
     "import { renderInspector } from './inspector.js';",
     "import { renderInspector } from './inspector.js';\nimport { AddressCompleter } from './address-completion.js';"),
    ('src/ui/browser.ts',
     'const drafts = new Map<number, string>();',
     "const drafts = new Map<number, string>();\nconst addressCompletion = new AddressCompleter(address, (input) => horizon.completeAddress(input), (draft) => {\n  editing = true; if (current?.activeId) drafts.set(current.activeId, draft);\n});"),
    ('src/ui/browser.ts',
     'if (editTab !== state.activeId) { editing = false; editTab = state.activeId; }',
     'if (editTab !== state.activeId) { addressCompletion.reset(); editing = false; editTab = state.activeId; }'),
    ('src/ui/browser.ts',
     "address.addEventListener('input', () => { editing = true; if (current?.activeId) drafts.set(current.activeId, address.value); });\n",
     ''),
    ('src/ui/browser.ts',
     "  if (event.key !== 'Escape') return;",
     "  if (event.key !== 'Escape' || event.isComposing) return;\n  if (event.target === address && addressCompletion.dismiss()) { event.preventDefault(); event.stopPropagation(); return; }\n  addressCompletion.reset();"),
    ('src/ui/browser.ts',
     '  event.preventDefault(); editing = false;\n  if (current?.activeId) drafts.delete(current.activeId);\n  void command({ action: \'navigate\', input: address.value });',
     "  event.preventDefault();\n  const input = addressCompletion.navigationInput(); addressCompletion.reset(); editing = false;\n  if (current?.activeId) drafts.delete(current.activeId);\n  void command({ action: 'navigate', input });"),
    ('src/main/ui-protocol.ts',
     "  '/browser.js': ['out/ui/src/ui/browser.js', 'text/javascript'],",
     "  '/browser.js': ['out/ui/src/ui/browser.js', 'text/javascript'],\n  '/address-completion.js': ['out/ui/src/ui/address-completion.js', 'text/javascript'],"),
    ('package.json',
     '    "test:library": "electron out/test/library/run.js",',
     '    "test:library": "electron out/test/library/run.js",\n    "test:autocomplete": "electron out/test/autocomplete/run.js",'),
    ('package.json',
     '&& npm run test:library && npm run test:restore',
     '&& npm run test:library && npm run test:autocomplete && npm run test:restore'),
    ('test/packaged/native.ts',
     '    shell.window.close(); await wait(() => shell.window.isDestroyed());',
     '''    stage = 'packaged bookmark completion';
    const completionDirectory = path.join(DATA, 'completion-library');
    const completionLibrary = { bookmarks: BookmarkStore.open(completionDirectory), history: HistoryStore.open(completionDirectory) };
    const completionUrl = `${fixture.origin('site')}/basic.html?t=packaged-completion`;
    completionLibrary.bookmarks.toggle(completionUrl, 'Saved fixture');
    const completionShell = new BrowserShell(ROOT, profile, initialized.status, undefined, undefined, completionLibrary);
    try {
      await completionShell.open();
      const completionUi = completionShell.ui.webContents;
      assert.equal(completionShell.state().library.bookmarks.length, 0);
      assert.equal(await js(completionUi, "window.horizon.completeAddress('site.local').then(result => result.url)"), completionUrl);
      await js(completionUi, "{ const a=document.getElementById('address'); a.focus(); a.value='site.local'; a.setSelectionRange(10,10); a.dispatchEvent(new InputEvent('input',{inputType:'insertText'})); }");
      await wait(() => js<boolean>(completionUi, `document.getElementById('address').value === ${JSON.stringify(completionUrl.slice(7))}`));
      assert.equal(await js(completionUi, "document.getElementById('address').selectionStart"), 10);
      await js(completionUi, "document.getElementById('navigation').requestSubmit()");
      await wait(() => completionShell.tabs.active!.contents.getURL() === completionUrl && !completionShell.tabs.active!.contents.isLoading());
    } finally {
      const completionContents = [completionShell.ui.webContents, ...completionShell.tabs.all.map((item) => item.contents)];
      completionShell.window.destroy(); await wait(() => completionContents.every((item) => item.isDestroyed()));
    }
    pass('ASAR bookmark lookup and inline suffix load from the allowlisted renderer module and submit the exact saved URL');
    shell.window.close(); await wait(() => shell.window.isDestroyed());'''),
    ('test/packaged/run.ts', '  assert.equal(native.passed, 54);', '  assert.equal(native.passed, 55);'),
])
