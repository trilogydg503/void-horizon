"""BUG-093: every tab stays closable however many are open.

- accessibility.css forced `.tab { flex-shrink: 0 }`, so tabs never shrank to the
  90-220 px range browser.css intends; tabs now shrink before the strip scrolls.
- The selected (new) tab is scrolled into view, so its close button is visible.
- The mouse wheel scrolls an overflowing strip sideways.
- Middle-click closes the tab under the pointer, as in Chrome/Brave.
Run with --test-only to add just the shell regression (RED reproduction).
"""
import sys
from patchlib import apply

CSS_OLD = ".tab { flex-shrink: 0; }\n"
CSS_NEW = "/* BUG-093: tabs shrink (90-220 px, browser.css) so the strip fits before it scrolls. */\n.tab { flex: 0 1 auto; }\n"

STATE_OLD = "let editTab: number | null = null;\n"
STATE_NEW = STATE_OLD + "/** BUG-093: the selected tab last scrolled into view, and the tab count at that time. */\nlet revealedTab: number | null = null; let revealedCount = 0;\n"

ITEM_OLD = "      item.append(activate, close); strip.append(item);\n"
ITEM_NEW = """      // BUG-093: middle-click closes the tab under the pointer, anywhere on it.
      item.addEventListener('mousedown', (event) => { if (event.button === 1) event.preventDefault(); });
      item.addEventListener('auxclick', (event) => { if (event.button === 1) { event.preventDefault(); void command({ action: 'close', id: tab.id }); } });
""" + ITEM_OLD

REVEAL_ANCHOR = "  element<HTMLButtonElement>('back').disabled = !active?.canGoBack;\n"
REVEAL_NEW = """  // BUG-093: a new or newly selected tab (and its close button) is scrolled into the strip.
  const selected = strip.querySelector<HTMLElement>('.tab[aria-selected=true]');
  if (selected && (state.activeId !== revealedTab || state.tabs.length !== revealedCount)) selected.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  revealedTab = state.activeId; revealedCount = state.tabs.length;
""" + REVEAL_ANCHOR

WHEEL_ANCHOR = "// A document action group too wide for the window scrolls sideways; the mouse wheel scrolls it (BUG-081).\n"
WHEEL_NEW = """// BUG-093: with more tabs than fit, the mouse wheel scrolls the tab strip sideways.
element('tabs').addEventListener('wheel', (event) => {
  const strip = element('tabs');
  const delta = event.deltaX || event.deltaY;
  if (delta === 0 || strip.scrollWidth <= strip.clientWidth) return;
  strip.scrollLeft += delta; event.preventDefault();
}, { passive: false });
""" + WHEEL_ANCHOR

TEST_ANCHOR = "    pass('Ctrl+T from website and Ctrl+W from UI use window-owned commands');\n"
TEST_NEW = TEST_ANCHOR + """
    // BUG-093: with many tabs, every tab (including the far-right one) can be closed.
    enter('tab strip reachability');
    const originalSize = shell.window.getSize();
    shell.window.setSize(1600, 1000); await delay(200);
    const strip = <T>(code: string): Promise<T> => evaluate<T>(ui, `(() => { const strip = document.getElementById('tabs'); ${code} })()`);
    const closeVisible = (selector: string): Promise<boolean> => strip<boolean>(`const box = strip.getBoundingClientRect();
      const close = strip.querySelector(${JSON.stringify(selector)}).lastElementChild; const r = close.getBoundingClientRect();
      return r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === close;`);
    const centre = (selector: string): Promise<{ x: number; y: number }> => strip(`const r = strip.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };`);
    const startTabs = shell.tabs.all.length; const added: Tab[] = [];
    await command({ action: 'new-tab' });
    const music = shell.tabs.active; added.push(music);
    await shell.tabs.navigate(music, `${fixture.origin('site')}/media.html?t=tabstrip`);
    await music.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => music.contents.isCurrentlyAudible());
    for (let index = 0; index < 9; index++) {
      await command({ action: 'new-tab' });
      const tab = shell.tabs.active; added.push(tab);
      await shell.tabs.navigate(tab, `${fixture.origin('site')}/basic.html?t=tabstrip${index}`);
      await tab.contents.executeJavaScript(`document.title = 'A long fixture page title for tab strip check ${index}'`);
    }
    await wait(async () => shell.tabs.all.every((tab) => !tab.contents.isLoading()) && await strip<boolean>("return [...strip.querySelectorAll('.tab button:first-child')].every((b) => !b.textContent.startsWith('…'))"));
    await delay(200);
    assert.ok(await strip<boolean>('return strip.scrollWidth <= strip.clientWidth + 1'), `${shell.tabs.all.length} long-titled tabs shrink to fit at 1600 px`);
    for (let index = 0; index < 14; index++) { await command({ action: 'new-tab' }); added.push(shell.tabs.active); }
    await delay(200);
    assert.ok(await strip<boolean>('return strip.scrollWidth > strip.clientWidth'), 'many tabs overflow the strip');
    assert.ok(await closeVisible('.tab[aria-selected=true]'), 'the new far-right tab shows its close button');
    await command({ action: 'activate', id: music.id }); await delay(150);
    assert.ok(await closeVisible(`[data-id="${music.id}"]`), 'activating a scrolled-away tab reveals it');
    await strip('strip.scrollLeft = 0; return 0'); await delay(100);
    const box = await centre('.tab');
    ui.sendInputEvent({ type: 'mouseWheel', x: box.x, y: box.y, deltaX: 0, deltaY: -240, canScroll: true });
    await wait(async () => await strip<number>('return strip.scrollLeft') > 0);
    // Middle-click a tab anywhere on it; real mouse input on the trusted UI.
    const doomed = added[1]!;
    await strip(`strip.querySelector('[data-id="${doomed.id}"]').scrollIntoView({ inline: 'nearest' }); return 0`);
    const target = await centre(`[data-id="${doomed.id}"] button`);
    ui.sendInputEvent({ type: 'mouseDown', x: target.x, y: target.y, button: 'middle', clickCount: 1 });
    ui.sendInputEvent({ type: 'mouseUp', x: target.x, y: target.y, button: 'middle', clickCount: 1 });
    await wait(() => doomed.contents.isDestroyed());
    // The owner's case: select the far-right tab and click its real close button.
    const last = added.at(-1)!;
    await command({ action: 'activate', id: last.id }); await delay(150);
    assert.ok(await closeVisible(`[data-id="${last.id}"]`));
    const closeAt = await centre(`[data-id="${last.id}"] button:last-child`);
    ui.sendInputEvent({ type: 'mouseDown', x: closeAt.x, y: closeAt.y, button: 'left', clickCount: 1 });
    ui.sendInputEvent({ type: 'mouseUp', x: closeAt.x, y: closeAt.y, button: 'left', clickCount: 1 });
    await wait(() => last.contents.isDestroyed());
    assert.ok(await closeVisible('.tab[aria-selected=true]'), 'the next selected tab is in view after closing');
    assert.equal(music.contents.isCurrentlyAudible(), true, 'started audio continues through tab strip changes');
    for (const tab of added) if (!tab.contents.isDestroyed()) await command({ action: 'close', id: tab.id });
    assert.equal(shell.tabs.all.length, startTabs);
    shell.window.setSize(originalSize[0]!, originalSize[1]!); await delay(200);
    pass('tabs shrink to fit; with many tabs the selected tab stays in view, the wheel scrolls the strip, middle-click and the far-right close button close tabs');
"""

hunks = [
    ('test/shell/run.ts', "import { isWebsiteTab, WEBSITE_WEB_PREFERENCES } from '../../src/main/tabs';",
     "import { isWebsiteTab, WEBSITE_WEB_PREFERENCES, type Tab } from '../../src/main/tabs';"),
    ('test/shell/run.ts', TEST_ANCHOR, TEST_NEW),
]
if '--test-only' not in sys.argv:
    hunks += [
        ('src/ui/accessibility.css', CSS_OLD, CSS_NEW),
        ('src/ui/browser.ts', STATE_OLD, STATE_NEW),
        ('src/ui/browser.ts', ITEM_OLD, ITEM_NEW),
        ('src/ui/browser.ts', REVEAL_ANCHOR, REVEAL_NEW),
        ('src/ui/browser.ts', WHEEL_ANCHOR, WHEEL_NEW),
    ]
apply('BUG-093 reachable tab strip', hunks)
