"""Owner request 2026-10-19: opening a bookmark adds a new tab instead of replacing the page.

An untouched new tab is reused (same rule as a second launch in `reveal`), so no empty
tab is left behind. History entries keep opening in the current tab.
Run with --test-only to add just the regression (RED reproduction before the fix).
"""
import sys
from patchlib import apply

SOURCE_OLD = """        if (!entry) throw new Error('Unknown entry');
        // Same path as the address bar: HTTPS preference, policy and Shield apply unchanged.
        return this.command({ action: 'navigate', input: entry.url });"""
SOURCE_NEW = """        if (!entry) throw new Error('Unknown entry');
        // Bookmarks open beside the current page (owner request); an untouched new tab is reused.
        const active = this.tabs.active;
        if (command.action === 'bookmark-open' && (!active || !isFreshTab(active))) await this.command({ action: 'new-tab' });
        // Same path as the address bar: HTTPS preference, policy and Shield apply unchanged.
        return this.command({ action: 'navigate', input: entry.url });"""

TEST_ANCHOR = "    assert.equal(b.shell.state().library.bookmarked, true);\n"
TEST_BLOCK = TEST_ANCHOR + """
    stage = 'bookmark opens in a new tab';
    const current = b.shell.tabs.active!;
    await current.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => current.contents.isCurrentlyAudible());
    const keptMarker = await evaluate<number>(current.contents, 'window.pageMarker');
    const keptTime = await evaluate<number>(current.contents, "document.querySelector('audio').currentTime");
    const loads = documents('h2', 'annoyance.html'); const count = b.shell.tabs.all.length;
    await click(b.shell, '#bookmarks');
    await wait(() => b.shell.state().bookmarksPanelOpen);
    await click(b.shell, '#bookmark-list [data-action="bookmark-open"]');
    await wait(() => documents('h2', 'annoyance.html') === loads + 1 && !b.shell.tabs.active!.contents.isLoading());
    await delay(300);
    const opened = b.shell.tabs.active!;
    assert.equal(b.shell.tabs.all.length, count + 1, 'a bookmark opens in an added tab');
    assert.notEqual(opened.id, current.id); assert.equal(opened.contents.getURL(), annoyance);
    assert.equal(b.shell.state().bookmarksPanelOpen, false);
    assert.equal(current.contents.getURL(), annoyance);
    assert.equal(await evaluate<number>(current.contents, 'window.pageMarker'), keptMarker, 'the current page is never reloaded');
    assert.ok(await evaluate<number>(current.contents, "document.querySelector('audio').currentTime") > keptTime);
    assert.equal(current.contents.isCurrentlyAudible(), true);
    pass('opening a bookmark adds a new active tab and leaves the current playing page untouched');

    await command(b.shell, { action: 'new-tab' });
    const blank = b.shell.tabs.active!; const total = b.shell.tabs.all.length;
    await command(b.shell, { action: 'bookmarks-panel', open: true });
    await click(b.shell, '#bookmark-list [data-action="bookmark-open"]');
    await wait(() => documents('h2', 'annoyance.html') === loads + 2 && !blank.contents.isLoading());
    assert.equal(b.shell.tabs.all.length, total, 'no empty tab is left behind');
    assert.equal(b.shell.tabs.active, blank); assert.equal(blank.contents.getURL(), annoyance);
    assert.equal(current.contents.isCurrentlyAudible(), true);
    pass('a bookmark opened from an untouched new tab loads there instead of leaving an empty tab');
"""

hunks = [('test/library/run.ts', TEST_ANCHOR, TEST_BLOCK)]
if '--test-only' not in sys.argv:
    hunks.append(('src/main/browser-shell.ts', SOURCE_OLD, SOURCE_NEW))
apply('Bookmarks open in a new tab', hunks)
