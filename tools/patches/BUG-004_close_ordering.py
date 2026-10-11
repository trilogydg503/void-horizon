"""BUG-004: serialize closes and wait for Chromium's completed Stay response.

Accepts the original source or the defer-only investigation experiment, which
still reproduced the race. Every anchor is validated before any file is written.
"""
from patchlib import ROOT, apply

OLD = '''  /** Resolve after destruction or a user choice to keep the page open. */
  async closeTab(id: number): Promise<void> {
    const tab = this.tabs.get(id);
    if (!tab || tab.contents.isDestroyed()) return;
    this.fullscreen.exitFor(id);
    await new Promise<void>((resolve) => {
      const cleanup = (): void => {
        tab.contents.off('destroyed', cleanup);
        tab.contents.off('will-prevent-unload', onPrevented);
        resolve();
      };
      const onPrevented = (event: Electron.Event): void => {
        // The earlier prompt handler prevents this event only when Leave was chosen.
        if (!event.defaultPrevented) cleanup();
      };
      tab.contents.once('destroyed', cleanup);
      tab.contents.on('will-prevent-unload', onPrevented);
      tab.contents.close({ waitForBeforeUnload: true });
    });
  }
'''
NEW = '''  /** Resolve after destruction or Chromium has completed the user's Stay response. */
  closeTab(id: number): Promise<void> {
    const pending = this.pendingCloses.get(id);
    if (pending) return pending;
    const tab = this.tabs.get(id);
    if (!tab || tab.contents.isDestroyed()) return Promise.resolve();
    this.fullscreen.exitFor(id);
    // will-prevent-unload runs BEFORE the renderer replies to the dialog. Resolving
    // there lets a second close join the first cancellation and never finish.
    // Electron 44.7.0 emits this internal marker after Chromium's response. It is
    // intentionally isolated here and must be reverified on every runtime upgrade.
    const lifecycle: NodeJS.EventEmitter = tab.contents;
    let stayCompletion: NodeJS.Immediate | undefined;
    let resolveClose!: () => void;
    let rejectClose!: (error: unknown) => void;
    const completion = new Promise<void>((resolve, reject) => { resolveClose = resolve; rejectClose = reject; });
    const detach = (): void => {
      clearImmediate(stayCompletion);
      lifecycle.off('destroyed', finish);
      lifecycle.off('-before-unload-fired', onBeforeUnload);
      this.pendingCloses.delete(id);
    };
    const finish = (): void => { detach(); resolveClose(); };
    const onBeforeUnload = (_event: Electron.Event, proceed: boolean): void => {
      // Leave still waits for actual destruction. Stay yields out of Chromium's
      // callback stack before another close can dispatch; no timeout/forced close.
      if (proceed === false && !stayCompletion) stayCompletion = setImmediate(finish);
    };
    this.pendingCloses.set(id, completion);
    lifecycle.once('destroyed', finish);
    lifecycle.on('-before-unload-fired', onBeforeUnload);
    try { tab.contents.close({ waitForBeforeUnload: true }); }
    catch (error: unknown) { detach(); rejectClose(error); }
    return completion;
  }
'''

if OLD.replace('if (!event.defaultPrevented) cleanup();',
               'if (!event.defaultPrevented) setImmediate(cleanup);') in (ROOT / 'src/main/tabs.ts').read_text(encoding='utf-8'):
    OLD = OLD.replace('if (!event.defaultPrevented) cleanup();',
                      'if (!event.defaultPrevented) setImmediate(cleanup);')

# Also accept the investigation version before the boolean payload was narrowed.
if NEW.replace('proceed === false', '!proceed') in (ROOT / 'src/main/tabs.ts').read_text(encoding='utf-8'):
    OLD = NEW.replace('proceed === false', '!proceed')

apply('BUG-004 close ordering', [
    ('src/main/tabs.ts',
     '  private readonly tabs = new Map<number, Tab>();',
     '  private readonly tabs = new Map<number, Tab>();\n  private readonly pendingCloses = new Map<number, Promise<void>>();'),
    ('src/main/tabs.ts', OLD, NEW),
    ('test/shell/run.ts',
     '      dialog.showMessageBoxSync = () => 1;\n',
     '      dialog.showMessageBoxSync = () => { prompts++; return 1; };\n'),
    ('test/shell/run.ts',
     "      enter('beforeunload: close, Leave', closeDetail);\n      await command({ action: 'close', id: second.id });\n      assert.equal(second.contents.isDestroyed(), true);",
     "      enter('beforeunload: close, Leave', closeDetail);\n      await command({ action: 'close', id: second.id });\n      assert.equal(prompts, 2);\n      assert.equal(second.contents.isDestroyed(), true);"),
    ('package.json',
     '    "test:shell": "electron out/test/shell/run.js",',
     '    "test:shell": "electron out/test/shell/run.js",\n    "test:beforeunload": "electron out/test/beforeunload/run.js",'),
    ('package.json',
     'npm run test:spike && npm run test:shell && npm run test:downloads',
     'npm run test:spike && npm run test:shell && npm run test:beforeunload && npm run test:downloads'),
])
