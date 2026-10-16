"""Native regressions: document toolbar buttons stay on the status row (BUG-081) and a
viewer PDF tab is labelled with its file name, never the cache token (BUG-082)."""
import sys
from patchlib import ROOT, apply

MARKER = "stage = 'document toolbar geometry';"
if MARKER in (ROOT / 'test/viewer/run.ts').read_text(encoding='utf-8'):
    print('BUG-081/082 viewer toolbar regression: already present')
    sys.exit(0)

apply('BUG-081/082 viewer toolbar regression', [
    # The owner's toolbar: two list names plus Bookmarks/History (TEMP-only library).
    ('test/viewer/run.ts',
     """  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Viewer fixtures', version: 'test' }], detail: '' };""",
     """  const status: ShieldStatus = { state: 'active', lists: [{ title: 'EasyList', version: 'test' }, { title: 'EasyPrivacy', version: 'test' }], detail: '' };"""),
    ('test/viewer/run.ts',
     """  const browser = new BrowserShell(ROOT, profile, status);""",
     """  fs.mkdirSync(path.join(temporary, 'library'));
  const library = { bookmarks: BookmarkStore.open(path.join(temporary, 'library')), history: HistoryStore.open(path.join(temporary, 'library')) };
  const browser = new BrowserShell(ROOT, profile, status, undefined, undefined, library);"""),
    ('test/viewer/run.ts',
     """import { BrowserShell } from '../../src/main/browser-shell';""",
     """import { BrowserShell } from '../../src/main/browser-shell';
import { BookmarkStore } from '../../src/main/bookmarks';
import { HistoryStore } from '../../src/main/history';"""),
    ('test/viewer/run.ts',
     """    pass("the PDF viewer's own Save keeps the cached bytes and ZoneId=3 with no new request or download row");
""",
     """    pass("the PDF viewer's own Save keeps the cached bytes and ZoneId=3 with no new request or download row");

    stage = 'document toolbar geometry';
    await wait(async () => await evaluate<string>(ui, `document.querySelector('.tab[data-id="${pdf.id}"] button').textContent`) === 'doc.pdf');
    assert.equal(browser.state().tabs.find((item) => item.id === pdf.id)?.title, 'doc.pdf');
    await command({ action: 'viewer-download', id: pdf.id });
    assert.match(browser.state().message, /^Saved a copy to .*doc \\(1\\)\\.pdf\\.$/);
    await toolbarFits('PDF', [1280, 1100, 1000, 900, 801, 800, 700, 640], 640);
    if (await captureArtifact(ui, path.join(ROOT, 'test-results/viewer-pdf-toolbar.png'))) console.log('PDF document toolbar captured for visual inspection');
    pass('BUG-081/082: PDF tab shows its file name; Download, Open in app and Print stay on the status row at every width');
"""),
    ('test/viewer/run.ts',
     """    assert.equal(await evaluate(ui, "document.getElementById('viewer-source').hidden"), false);
    pass('Markdown renders raw HTML as text, keeps only web links (resolved to the source) and holds images back');
""",
     """    assert.equal(await evaluate(ui, "document.getElementById('viewer-source').hidden"), false);
    await toolbarFits('Markdown', [1280, 1100, 1000, 900, 801, 800, 700, 640], 800);
    pass('Markdown renders raw HTML as text, keeps only web links (resolved to the source) and holds images back');
"""),
    ('test/viewer/run.ts',
     """  const click = (contents: WebContents, y: number): void => {
""",
     """  /**
   * BUG-081: status-row buttons once wrapped under the page view. Every visible button must lie in
   * the row; buttons outside the document group lie in the window; the group lies in the window and
   * shows Print unscrolled; any group button can be scrolled into the group's box; at `fitsFrom`
   * and wider nothing needs scrolling, and narrower the mouse wheel scrolls the group.
   */
  const toolbarFits = async (label: string, widths: number[], fitsFrom: number): Promise<void> => {
    for (const width of widths) {
      browser.window.setContentSize(width, width === 640 ? 400 : 800);
      await delay(250);
      const layout = await evaluate<{ problems: string[]; scrolls: boolean; box: { x: number; y: number } }>(ui, `(() => {
        const row = document.querySelector('.status').getBoundingClientRect();
        const tools = document.getElementById('viewer-tools'); const box = tools.getBoundingClientRect();
        const inside = (r, left, right) => r.top >= row.top - 0.5 && r.bottom <= row.bottom + 0.5 && r.left >= left - 0.5 && r.right <= right + 0.5;
        const problems = [];
        if (!inside(box, 0, innerWidth)) problems.push('viewer-tools ' + JSON.stringify(box));
        tools.scrollLeft = 0;
        if (!inside(document.getElementById('viewer-print').getBoundingClientRect(), box.left, box.right)) problems.push('Print needs scrolling');
        for (const button of document.querySelectorAll('.status button')) {
          if (!button.getClientRects().length) continue;
          if (tools.contains(button)) button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const r = button.getBoundingClientRect();
          if (!(tools.contains(button) ? inside(r, box.left, box.right) : inside(r, 0, innerWidth))) problems.push(button.id + ' ' + JSON.stringify(r));
        }
        tools.scrollLeft = 0;
        return { problems, scrolls: tools.scrollWidth > tools.clientWidth + 1, box: { x: Math.round(box.left + box.width / 2), y: Math.round(box.top + box.height / 2) } };
      })()`);
      assert.deepEqual(layout.problems, [], `${label} toolbar at ${width}px`);
      if (width >= fitsFrom) assert.equal(layout.scrolls, false, `${label} toolbar fits unscrolled at ${width}px`);
      else {
        assert.equal(layout.scrolls, true, `${label} toolbar scrolls at ${width}px`);
        ui.sendInputEvent({ type: 'mouseWheel', x: layout.box.x, y: layout.box.y, deltaX: 0, deltaY: -120, canScroll: true });
        await wait(async () => await evaluate<number>(ui, "document.getElementById('viewer-tools').scrollLeft") > 0);
        await evaluate(ui, "document.getElementById('viewer-tools').scrollLeft = 0");
      }
    }
    browser.window.setContentSize(1280, 800);
    await delay(250);
  };
  const click = (contents: WebContents, y: number): void => {
"""),
])
