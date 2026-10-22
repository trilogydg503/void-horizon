"""BUG-094: a crashed page is explained instead of leaving a silent blank tab.

The 2026-10-21 soak crashed 20 renderers: Reload always recovered the page, but the
UI kept the normal title, security text and "Development preview" message, so a blank
page gave no hint. A renderer loss (any reason except a clean exit) now sets a
per-tab message with Reload guidance, prefixes the tab label with "Crashed ·" and
shows "Page stopped working". Reload/back/forward/navigation clear the message as
for other per-tab messages. No automatic reload; media never auto-restarts.
"""
from patchlib import apply

SHARED = 'src/shared/browser.ts'
SHELL = 'src/main/browser-shell.ts'
UI = 'src/ui/browser.ts'
TEST = 'test/shell/run.ts'

TYPE_OLD = "  hasPdf?: boolean;\n"
TYPE_NEW = TYPE_OLD + "  /** BUG-094: the page's renderer is gone (crash, kill, OOM); Reload recovers it. */\n  crashed?: boolean;\n"

STATE_OLD = "hasPdf: pdfFrame(tab.contents) !== undefined,"
STATE_NEW = "hasPdf: pdfFrame(tab.contents) !== undefined, crashed: tab.contents.isCrashed(),"

CONTENTS_OLD = "onContents: (contents) => this.editing.attach(contents),"
CONTENTS_NEW = "onContents: (contents) => { this.editing.attach(contents); this.explainCrashes(contents); },"

METHOD_ANCHOR = "  private navigationError(id: number, error: unknown): void {\n"
METHOD_NEW = """  /** BUG-094: a lost renderer is explained instead of leaving a silent blank tab. */
  private explainCrashes(contents: WebContents): void {
    const gone = (_event: Electron.Event, details: Electron.RenderProcessGoneDetails): void => {
      if (details.reason === 'clean-exit' || contents.isDestroyed()) return;
      this.messages.set(contents.id, `This page stopped working (${details.reason}). Press Reload (F5) to load it again.`);
      this.publish();
    };
    contents.on('render-process-gone', gone);
    contents.once('destroyed', () => contents.off('render-process-gone', gone));
  }

""" + METHOD_ANCHOR

LABEL_OLD = "button.textContent = `${tab.deferred ? 'Saved · ' : ''}"
LABEL_NEW = "button.textContent = `${tab.crashed ? 'Crashed · ' : ''}${tab.deferred ? 'Saved · ' : ''}"

SECURITY_OLD = "element('security').textContent = active?.viewer ? viewerLabel(active.viewer)"
SECURITY_NEW = "element('security').textContent = active?.crashed ? 'Page stopped working' : active?.viewer ? viewerLabel(active.viewer)"

TEST_ANCHOR = "    pass('tabs shrink to fit; with many tabs the selected tab stays in view, the wheel scrolls the strip, middle-click and the far-right close button close tabs');\n"
TEST_NEW = TEST_ANCHOR + """
    // BUG-094: a crashed page is explained and Reload recovers it.
    enter('crashed tab explanation');
    const uiText = (selector: string): Promise<string> => evaluate<string>(ui, `document.querySelector(${JSON.stringify(selector)}).textContent`);
    await command({ action: 'new-tab' });
    const crashing = shell.tabs.active;
    await shell.tabs.navigate(crashing, `${fixture.origin('site')}/basic.html?t=crash094`);
    await wait(() => !crashing.contents.isLoading());
    assert.doesNotMatch(await uiText('#message'), /stopped working/);
    crashing.contents.forcefullyCrashRenderer();
    await wait(async () => (await uiText('#message')).includes('stopped working'));
    assert.match(await uiText('#message'), /Press Reload \\(F5\\)/);
    assert.match(await uiText('.tab[aria-selected=true] button'), /^Crashed · /);
    assert.equal(await uiText('#security'), 'Page stopped working');
    const crashLoads = fixture.seen('crash094', 'site').length;
    await command({ action: 'reload' });
    await wait(async () => fixture.seen('crash094', 'site').length > crashLoads && !crashing.contents.isLoading() && !crashing.contents.isCrashed()
      && !(await uiText('#message')).includes('stopped working'));
    assert.doesNotMatch(await uiText('.tab[aria-selected=true] button'), /Crashed/);
    assert.notEqual(await uiText('#security'), 'Page stopped working');
    await command({ action: 'close', id: crashing.id });
    pass('a crashed page shows Crashed and Reload guidance instead of a silent blank tab; Reload recovers it');
"""

apply('BUG-094 explain crashed tabs', [
    (SHARED, TYPE_OLD, TYPE_NEW),
    (SHELL, STATE_OLD, STATE_NEW),
    (SHELL, CONTENTS_OLD, CONTENTS_NEW),
    (SHELL, METHOD_ANCHOR, METHOD_NEW),
    (UI, LABEL_OLD, LABEL_NEW),
    (UI, SECURITY_OLD, SECURITY_NEW),
    (TEST, TEST_ANCHOR, TEST_NEW),
])
