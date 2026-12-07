"""Regressions for tab rearrangement (owner request 2026-12-07; source patch tab_rearrange.py).

- test/unit/browser.test.ts: 'move-tab' payloads are exact and bounded; tab-drag.js is served.
- test/shell/run.ts: real mouse input on the trusted strip drags a playing tab and a dormant
  saved tab; the preview is UI-only until the drop; dragging never selects or loads a tab;
  Escape puts it back and its release clicks nothing; a short jitter is still a click;
  Ctrl+Shift+PageUp/PageDown from the UI and from a website move the selected tab; foreign
  and out-of-range moves are refused; audio continues and no page reloads.
- test/restore/run.ts: a rearranged dormant window saves its new order and active index and
  restores it after restart, without requesting any saved website.

Run: python "tools\\patches\\tab_rearrange_tests.py"
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patchlib import apply  # noqa: E402

UNIT = 'test/unit/browser.test.ts'
SHELL = 'test/shell/run.ts'
RESTORE = 'test/restore/run.ts'

SHELL_STAGE = r"""    // Owner request 2026-12-07: rearrange tabs by dragging them in the strip, or with Ctrl+Shift+PageUp/PageDown.
    enter('tab rearrangement', () => `order=${shell.tabs.all.map((tab) => tab.id).join(',')}`);
    const order = (): number[] => shell.tabs.all.map((tab) => tab.id);
    const shownOrder = (): Promise<number[]> => strip<number[]>("return [...strip.querySelectorAll(':scope > .tab')].map((item) => Number(item.dataset.id))");
    const press = async (contents: WebContents, keyCode: string, modifiers: Array<'control' | 'shift'>): Promise<void> => {
      contents.focus(); await delay(200);
      contents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
      contents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
    };
    const startOrder = order();
    await command({ action: 'new-tab' });
    const playing = shell.tabs.active;
    await shell.tabs.navigate(playing, `${fixture.origin('site')}/media.html?t=rearrange-audio`);
    await playing.contents.executeJavaScript("window.__marker = 'kept'; document.querySelector('audio').play()", true);
    await wait(() => playing.contents.isCurrentlyAudible());
    const savedUrl = `${fixture.origin('site')}/basic.html?t=rearrange-saved`;
    const dormant = shell.tabs.createTab(profile, { activate: false, restore: { url: savedUrl, title: 'Saved rearrange fixture' } });
    await command({ action: 'new-tab' });
    const freshOne = shell.tabs.active;
    await command({ action: 'new-tab' });
    const freshTwo = shell.tabs.active;
    await wait(async () => (await shownOrder()).join() === order().join());
    const loads = (): number => fixture.seen('rearrange-saved').length;
    // Refused: foreign tab, out of range, malformed. Nothing moves.
    const unmoved = order();
    for (const payload of [{ action: 'move-tab', id: 999999, index: 0 }, { action: 'move-tab', id: playing.id, index: order().length },
      { action: 'move-tab', id: playing.id, index: -1 }, { action: 'move-tab', id: playing.id, index: 0.5 }, { action: 'move-tab', id: playing.id }])
      assert.equal(await evaluate(ui, `window.horizon.command(${JSON.stringify(payload)}).then(() => false, () => true)`), true, JSON.stringify(payload));
    assert.deepEqual(order(), unmoved);
    // The command: the dormant saved tab goes first. It stays dormant and unrequested; the selection is unchanged.
    await command({ action: 'move-tab', id: dormant.id, index: 0 });
    assert.equal(order()[0], dormant.id);
    assert.deepEqual(order().filter((id) => id !== dormant.id), unmoved.filter((id) => id !== dormant.id));
    assert.deepEqual(shell.state().tabs.map((tab) => tab.id), order());
    await wait(async () => (await shownOrder()).join() === order().join());
    assert.equal(shell.tabs.active, freshTwo);
    assert.equal(dormant.restorePending, true); assert.equal(loads(), 0);
    // Real mouse drag: the playing tab, from its place to the far left. The strip previews; the main process
    // keeps its order until the drop; the dragged tab is not selected; the page is not reloaded.
    await strip('strip.scrollLeft = 0; return 0');
    const from = await centre(`[data-id="${playing.id}"] button`);
    const leftmost = await centre(`[data-id="${order()[0]}"]`);
    const held = ['leftbuttondown'] as const;
    const beforeDrag = order();
    ui.sendInputEvent({ type: 'mouseDown', x: from.x, y: from.y, button: 'left', clickCount: 1 });
    for (let step = 1; step <= 12; step++) {
      ui.sendInputEvent({ type: 'mouseMove', x: Math.round(from.x + (leftmost.x - 40 - from.x) * step / 12), y: from.y, modifiers: [...held] });
      await delay(20);
    }
    await wait(async () => (await shownOrder())[0] === playing.id);
    assert.equal(await strip<boolean>(`return strip.querySelector('[data-id="${playing.id}"]').classList.contains('dragging')`), true);
    assert.deepEqual(order(), beforeDrag, 'the main order waits for the drop');
    ui.sendInputEvent({ type: 'mouseUp', x: leftmost.x - 40, y: from.y, button: 'left', clickCount: 1 });
    await wait(() => order()[0] === playing.id);
    await wait(async () => (await shownOrder()).join() === order().join());
    assert.equal(await strip<number>("return strip.querySelectorAll('.dragging').length"), 0);
    assert.equal(shell.tabs.active, freshTwo, 'dragging never selects a tab');
    assert.equal(await playing.contents.executeJavaScript('window.__marker'), 'kept');
    assert.equal(playing.contents.isCurrentlyAudible(), true);
    // Escape during a drag puts the dormant tab back; releasing over it then clicks nothing (it would load it).
    const settled = order();
    const grab = await centre(`[data-id="${dormant.id}"] button`);
    ui.sendInputEvent({ type: 'mouseDown', x: grab.x, y: grab.y, button: 'left', clickCount: 1 });
    for (let step = 1; step <= 6; step++) { ui.sendInputEvent({ type: 'mouseMove', x: grab.x + step * 45, y: grab.y, modifiers: [...held] }); await delay(20); }
    await wait(async () => (await shownOrder()).join() !== settled.join());
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' }); ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await wait(async () => (await shownOrder()).join() === settled.join());
    ui.sendInputEvent({ type: 'mouseMove', x: grab.x, y: grab.y, modifiers: [...held] }); await delay(20);
    ui.sendInputEvent({ type: 'mouseUp', x: grab.x, y: grab.y, button: 'left', clickCount: 1 });
    await delay(300);
    assert.deepEqual(order(), settled);
    assert.equal(shell.tabs.active, freshTwo); assert.equal(dormant.restorePending, true); assert.equal(loads(), 0);
    // A press that barely moves is still a click: it selects the tab.
    const jitter = await centre(`[data-id="${freshOne.id}"] button`);
    ui.sendInputEvent({ type: 'mouseDown', x: jitter.x, y: jitter.y, button: 'left', clickCount: 1 });
    ui.sendInputEvent({ type: 'mouseMove', x: jitter.x + 3, y: jitter.y, modifiers: [...held] }); await delay(20);
    ui.sendInputEvent({ type: 'mouseUp', x: jitter.x + 3, y: jitter.y, button: 'left', clickCount: 1 });
    await wait(() => shell.tabs.active === freshOne);
    assert.deepEqual(order(), settled);
    // Keyboard from the browser UI: Ctrl+Shift+PageUp moves the selected tab one place left.
    const keyed = order().indexOf(freshOne.id);
    await press(ui, 'PageUp', ['control', 'shift']);
    await wait(() => order().indexOf(freshOne.id) === keyed - 1);
    // Keyboard from a website: select the playing tab (first), move it right, then PageUp twice: the second stays put.
    await command({ action: 'activate', id: playing.id });
    await press(playing.contents, 'PageDown', ['control', 'shift']);
    await wait(() => order()[1] === playing.id);
    await press(playing.contents, 'PageUp', ['control', 'shift']);
    await wait(() => order()[0] === playing.id);
    const atStart = order();
    await press(playing.contents, 'PageUp', ['control', 'shift']);
    await delay(300);
    assert.deepEqual(order(), atStart);
    await wait(async () => (await shownOrder()).join() === order().join());
    assert.equal(shell.tabs.active, playing);
    assert.equal(await playing.contents.executeJavaScript('window.__marker'), 'kept');
    assert.equal(playing.contents.isCurrentlyAudible(), true, 'started audio continues through rearranging');
    assert.equal(dormant.restorePending, true); assert.equal(loads(), 0);
    await playing.contents.executeJavaScript("document.querySelector('audio').pause()");
    for (const tab of [playing, dormant, freshOne, freshTwo]) await command({ action: 'close', id: tab.id });
    assert.deepEqual(order(), startOrder);
    pass('tabs rearrange by mouse drag and Ctrl+Shift+PageUp/PageDown; the drag never selects or loads a tab, Escape puts it back, foreign or out-of-range moves are refused and audio continues');

"""

RESTORE_STAGE = r"""    stage = 'rearranged order is saved';
    const moved = path.join(temporary, 'rearranged'); fs.mkdirSync(moved);
    const seededTabs = ['one', 'two', 'three'].map((name) => ({ url: `${fixture.origin('site')}/basic.html?t=rearrange-${name}`, title: `Saved ${name}` }));
    const seed = SessionStore.open(moved); seed.update(seededTabs, 2); seed.flush();
    const r = open(moved); await r.shell.open();
    const [one, two, three] = r.shell.tabs.all;
    assert.equal(r.shell.tabs.active, three);
    await r.shell.command({ action: 'move-tab', id: three!.id, index: 0 });
    await r.shell.command({ action: 'move-tab', id: one!.id, index: 2 });
    assert.deepEqual(r.shell.tabs.all, [three, two, one]);
    r.store.flush();
    assert.deepEqual(r.store.snapshot.tabs.map((tab) => tab.title), ['Saved three', 'Saved two', 'Saved one']);
    assert.equal(r.store.snapshot.activeIndex, 0);
    await destroyed(r.shell, true);
    const s = open(moved); await s.shell.open(); await delay(350);
    assert.deepEqual(s.shell.state().tabs.map((tab) => tab.title), ['Saved three', 'Saved two', 'Saved one']);
    assert.equal(s.shell.tabs.active, s.shell.tabs.all[0]);
    assert.equal(s.shell.tabs.all.every((tab) => tab.restorePending), true);
    for (const name of ['one', 'two', 'three']) assert.equal(fixture.seen(`rearrange-${name}`).length, 0, name);
    await destroyed(s.shell, true);
    pass('a rearranged window saves its new order and selected tab; restart restores both without requesting saved websites');

"""

HUNKS = [
    (UNIT,
     "import { parseCommand } from '../../src/shared/browser';\n",
     "import { parseCommand } from '../../src/shared/browser';\n"
     "import { uiAsset } from '../../src/main/ui-protocol';\n"),
    (UNIT,
     "  for (const mode of ['balanced', 'strict']) assert.deepEqual(parseCommand({ action: 'shield-mode', mode }), { action: 'shield-mode', mode });\n"
     "});\n",
     "  for (const mode of ['balanced', 'strict']) assert.deepEqual(parseCommand({ action: 'shield-mode', mode }), { action: 'shield-mode', mode });\n"
     "});\n\n"
     "test('tab rearrangement: move-tab payloads are exact and the drag module is served', () => {\n"
     "  for (const payload of [{ action: 'move-tab', id: 1 }, { action: 'move-tab', index: 0 }, { action: 'move-tab', id: 0, index: 0 },\n"
     "    { action: 'move-tab', id: 1, index: -1 }, { action: 'move-tab', id: 1, index: 1.5 }, { action: 'move-tab', id: 1, index: '2' },\n"
     "    { action: 'move-tab', id: 1, index: Number.MAX_SAFE_INTEGER + 1 }, { action: 'move-tab', id: 1, index: 0, window: 2 }])\n"
     "    assert.throws(() => parseCommand(payload), Error, JSON.stringify(payload));\n"
     "  assert.deepEqual(parseCommand({ action: 'move-tab', id: 7, index: 0 }), { action: 'move-tab', id: 7, index: 0 });\n"
     "  assert.deepEqual(parseCommand({ index: 3, id: 7, action: 'move-tab' }), { action: 'move-tab', id: 7, index: 3 });\n"
     "  assert.deepEqual(uiAsset('void://browser/tab-drag.js'), ['out/ui/src/ui/tab-drag.js', 'text/javascript']);\n"
     "  assert.equal(uiAsset('void://browser/tab-drag.ts'), undefined);\n"
     "});\n"),

    (SHELL,
     "    // BUG-094: a crashed page is explained and Reload recovers it.\n",
     SHELL_STAGE + "    // BUG-094: a crashed page is explained and Reload recovers it.\n"),

    (RESTORE,
     "    stage = 'private isolation';\n",
     RESTORE_STAGE + "    stage = 'private isolation';\n"),
]

if __name__ == '__main__':
    apply('tab_rearrange_tests', HUNKS)
