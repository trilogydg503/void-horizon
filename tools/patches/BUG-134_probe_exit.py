"""Make automatic blank-window verification fail on bad or incomplete cycles."""
from pathlib import Path
from patchlib import apply, ROOT

# The source's original automatic block is bounded by stable, unique anchors.
file = 'tools/blank-window-real.mjs'
source = (ROOT / file).read_text(encoding='utf-8')
start = source.index('  if (CYCLES > 0) {')
end = source.index("  shell.window.on('focus'", start)
old = source[start:end]
new = '''  if (CYCLES > 0) {
    let wrongAfterRestore = 0; let hiddenAfterRestore = 0; let wrongWhileMinimized = 0;
    let completedCycles = 0; let captureErrors = 0;
    try {
      for (let cycle = 1; cycle <= CYCLES && !shell.window.isDestroyed(); cycle++) {
        log('cycle', { cycle });
        shell.window.minimize();
        await delay(AWAY_MS);
        if (shell.window.isDestroyed()) break;
        const away = layoutState();
        if (away.ui[2] === 0 || (away.tab && away.tab[2] === 0)) wrongWhileMinimized++;
        log('before-restore', { layout: away, page: await pageState() });
        if (shell.window.isDestroyed()) break;
        shell.window.restore(); shell.window.focus();
        await delay(1500);
        if (shell.window.isDestroyed()) break;
        const back = layoutState(); const page = await pageState();
        if (shell.window.isDestroyed()) break;
        // Pixel brightness is diagnostic: legitimate dark content must not fail a cycle.
        // A thrown capture error means that observation could not be collected.
        let captured;
        try { captured = await pixels(); }
        catch (error) { captureErrors++; captured = { verdict: 'CAPTURE-ERROR', message: String(error) }; }
        if (shell.window.isDestroyed()) break;
        log('after-restore', { layout: back, page, pixels: captured });
        if (back.wrong) wrongAfterRestore++;
        if (!page.uiPage.startsWith('visible') || !page.tabPage.startsWith('visible')) hiddenAfterRestore++;
        completedCycles++;
      }
    } finally { clearInterval(watcher); }
    const passed = completedCycles === CYCLES && wrongWhileMinimized === 0 && wrongAfterRestore === 0
      && hiddenAfterRestore === 0 && captureErrors === 0;
    log('summary', { cycles: CYCLES, completedCycles, wrongWhileMinimized, wrongAfterRestore, hiddenAfterRestore, captureErrors, passed });
    app.exit(passed ? 0 : 1);
    return;
  }
'''
if old == new:
    print('BUG-134_probe_exit: already applied')
else:
    # Reject a different implementation rather than silently replacing later work.
    assert "log('summary', { cycles: CYCLES, wrongWhileMinimized, wrongAfterRestore, hiddenAfterRestore });" in old
    apply('BUG-134_probe_exit', [(file, old, new)])
