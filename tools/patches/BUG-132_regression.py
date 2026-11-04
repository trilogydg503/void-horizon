"""BUG-132 regression: views must survive minimize, including page events while minimized.

Adds one shell-suite check and raises the remaining-bug runner's completion marker to match.
Applied before the fix so the check is seen failing first.

Run: python "tools\\patches\\BUG-132_regression.py"  (idempotent)
"""
from patchlib import apply

ANCHOR = """    await delay(200);
    if (await captureArtifact(ui, path.join(ROOT, 'test-results/shell-preview.png'))) pass('shell screenshot captured for visual inspection');
"""

CHECK = """    // BUG-132: a minimized window reports 0x0 content bounds. Page events and state updates while
    // minimized must not shrink the views, and a restored window must not need a manual resize.
    const assertFilled = async (label: string): Promise<void> => {
      await delay(200);
      const { width, height } = shell.window.getContentBounds();
      assert.ok(width > 0 && height > 0, `${label}: content size`);
      assert.deepEqual(shell.ui.getBounds(), { x: 0, y: 0, width, height }, `${label}: toolbar view`);
      const tab = shell.tabs.active!;
      assert.deepEqual(tab.view.getBounds(), { x: 0, y: 132, width, height: height - 132 }, `${label}: page view`);
      assert.equal(tab.view.getVisible(), true, `${label}: page view shown`);
      await wait(async () => await evaluate<string>(ui, 'document.visibilityState') === 'visible'
        && await evaluate<string>(tab.contents, 'document.visibilityState') === 'visible');
    };
    const minimizeWithEvents = async (): Promise<void> => {
      shell.window.minimize();
      await wait(() => shell.window.isMinimized());
      const tab = shell.tabs.active!;
      const stopped = new Promise<void>((resolve) => { tab.contents.once('did-stop-loading', () => resolve()); });
      tab.contents.reload();
      await stopped;
      shell.refresh();
    };
    const restore = async (): Promise<void> => {
      shell.window.restore();
      await wait(() => !shell.window.isMinimized());
      shell.window.focus();
    };
    await command({ action: 'navigate', input: `${fixture.origin('site')}/basic.html?t=minimized` });
    await wait(() => !shell.tabs.active!.contents.isLoading() && shell.tabs.active!.contents.getURL().includes('t=minimized'));
    await assertFilled('before minimize');
    await minimizeWithEvents(); await restore();
    await assertFilled('restored');
    shell.window.maximize();
    await wait(() => shell.window.isMaximized());
    await minimizeWithEvents(); await restore();
    assert.equal(shell.window.isMaximized(), true);
    await assertFilled('restored to maximized');
    shell.window.unmaximize();
    await wait(() => !shell.window.isMaximized());
    await assertFilled('unmaximized');
    // A tab that becomes active while minimized has never been given this window's size.
    const minimizedFirst = shell.tabs.active;
    const minimizedOther = shell.tabs.createTab(profile, { activate: false });
    await shell.tabs.navigate(minimizedOther, `${fixture.origin('site')}/basic.html?t=minimized-other`);
    await wait(() => !minimizedOther.contents.isLoading());
    shell.window.minimize();
    await wait(() => shell.window.isMinimized());
    shell.tabs.activate(minimizedOther.id);
    await restore();
    await assertFilled('tab switched while minimized');
    shell.tabs.activate(minimizedFirst.id);
    await shell.tabs.closeTab(minimizedOther.id);
    await assertFilled('back on the first tab');
    pass('BUG-132: minimize keeps toolbar and page views filled after page events, maximize and a tab switch');

"""

apply('BUG-132_regression', [
    ('test/shell/run.ts', ANCHOR, CHECK + ANCHOR),
    ('test/open-bugs/plan.ts',
     "gate('blank-popup', ['BUG-071'], 'electron', 'shell/run', [], /Shell summary: 31 PASS/),",
     "gate('blank-popup', ['BUG-071'], 'electron', 'shell/run', [], /Shell summary: 32 PASS/),"),
])
