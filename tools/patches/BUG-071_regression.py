"""BUG-071 regression: a user-activated popup whose opener writes into about:blank.

Adds a fixture page and a shell-suite check that the trusted UI shows the popup's
real address instead of the new-tab treatment, while the opener keeps playing.
"""
from patchlib import apply

FIXTURE_ANCHOR = "  'site/unsolicited.html': () => `<!doctype html><title>unsolicited</title>`,\n"
FIXTURE = FIXTURE_ANCHOR + '''
  // BUG-071: a gesture opens about:blank and the opener writes a "loading" page into it.
  'site/scripted-popup.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><title>scripted opener</title>
<style>#pop { position: fixed; left: 0; top: 0; width: 300px; height: 200px; }</style>
</head><body>
<button id="pop">open written popup</button>
<audio id="a" src="${s.origin('cdn')}/tone.wav?t=${t}" loop preload="auto"></audio>
<script>
  window.__updates = 0;
  document.getElementById('a').addEventListener('timeupdate', () => { window.__updates++; });
  document.getElementById('pop').addEventListener('click', () => {
    const w = window.open('');
    w.document.write('<!doctype html><title>Loading...</title><p>Please wait, this may take a moment</p>');
    w.document.close();
  });
</script>
</body></html>`,
'''

TEST_ANCHOR = '    // Real before-input-event paths from both trusted UI and website contents.\n'
TEST = '''    // BUG-071: a script-written about:blank popup is not presented as the browser's own new tab.
    enter('BUG-071: scripted popup', () => `tabs=${shell.tabs.all.length}`);
    await command({ action: 'new-tab' });
    const opener = shell.tabs.active!;
    await command({ action: 'navigate', input: `${fixture.origin('site')}/scripted-popup.html?t=bug071` });
    await wait(() => !opener.contents.isLoading() && opener.contents.getURL().includes('bug071'));
    await opener.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => opener.contents.isCurrentlyAudible());
    opener.contents.sendInputEvent({ type: 'mouseDown', x: 30, y: 30, button: 'left', clickCount: 1 });
    opener.contents.sendInputEvent({ type: 'mouseUp', x: 30, y: 30, button: 'left', clickCount: 1 });
    await wait(() => shell.tabs.all.some((tab) => tab.openerId === opener.id && tab.contents.getTitle() === 'Loading...'));
    const written = shell.tabs.all.find((tab) => tab.openerId === opener.id)!;
    assert.equal(written.contents.getURL(), 'about:blank');
    assert.equal(shell.tabs.active, written);
    assert.equal(written.view.getVisible(), true);
    await wait(async () => evaluate<boolean>(ui, "document.getElementById('real-url').textContent === 'about:blank' && document.querySelector('.tab[aria-selected=true] button').textContent === 'Loading...'"));
    const shown = await evaluate<{ address: string; security: string }>(ui, "({address: document.getElementById('address').value, security: document.getElementById('security').textContent})");
    assert.deepEqual(shown, { address: 'about:blank', security: 'Blank page · no web address' });
    const updates = await evaluate<number>(opener.contents, 'window.__updates');
    await delay(500);
    assert.ok(await evaluate<number>(opener.contents, 'window.__updates') > updates);
    assert.equal(await evaluate(opener.contents, "document.querySelector('audio').paused"), false);
    assert.equal(opener.contents.isCurrentlyAudible(), true);
    await command({ action: 'close', id: written.id });
    await command({ action: 'close', id: opener.id });
    await command({ action: 'new-tab' });
    const blank = shell.tabs.active;
    assert.ok(blank && blank !== written);
    await wait(() => !blank.contents.isLoading());
    await wait(async () => evaluate<boolean>(ui, "document.getElementById('security').textContent === 'New tab'"));
    assert.equal(await evaluate(ui, "document.getElementById('address').value"), '');
    assert.equal(blank.view.getVisible(), false);
    await command({ action: 'close', id: blank.id });
    await command({ action: 'activate', id: second.id });
    pass('a script-written about:blank popup shows its real address, not the new-tab label; opener audio continues');

''' + TEST_ANCHOR

apply('BUG-071 scripted about:blank popup regression', [
    ('test/fixtures/server.ts', FIXTURE_ANCHOR, FIXTURE),
    ('test/shell/run.ts', TEST_ANCHOR, TEST),
])
