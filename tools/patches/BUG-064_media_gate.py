"""Check started audio/document across replacement refusal and retained-file retry."""
import sys
from patchlib import ROOT, apply

source = (ROOT / 'test/save-as/run.ts').read_text(encoding='utf-8')
packaged = (ROOT / 'test/packaged/native.ts').read_text(encoding='utf-8')
if 'window.__retrySaveMarker' in source and 'retryMedia.ticks' in source and 'afterRetryMedia.ticks' in packaged:
    print('BUG-064 save retry media evidence: 0 changes, later loop-safe evidence present')
    sys.exit(0)

apply('BUG-064 save retry media evidence', [
    ('test/save-as/run.ts', "    stage = 'BUG-064 locked replacement';\n    const lockedTarget", '''    stage = 'BUG-064 locked replacement';
    const retryAudio = browser.tabs.createTab(profile, { activate: false });
    await browser.tabs.navigate(retryAudio, `${media.origin('site')}/media.html?t=retry-save-audio`);
    await retryAudio.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => retryAudio.contents.isCurrentlyAudible());
    await retryAudio.contents.executeJavaScript('window.__retrySaveMarker = 1');
    const retryMedia = await evaluate<{ marker: number; time: number }>(retryAudio.contents, "({marker: window.__retrySaveMarker, time: document.querySelector('audio').currentTime})");
    await command(browser, { action: 'downloads-panel', open: true });
    const lockedTarget'''),
    ('test/save-as/run.ts', "      assert.equal(requests.length, requestCount, 'Save again must not request the download again');", '''      assert.equal(requests.length, requestCount, 'Save again must not request the download again');
      assert.equal(await evaluate(retryAudio.contents, 'window.__retrySaveMarker'), retryMedia.marker);
      assert.ok(await evaluate<number>(retryAudio.contents, "document.querySelector('audio').currentTime") > retryMedia.time);
      assert.ok(retryAudio.contents.isCurrentlyAudible());'''),
    ('test/packaged/native.ts', "    const locked = path.join(chosen, 'locked-replacement.txt');", '''    const retryMedia = await js<{ marker: number; time: number }>(tab.contents, '({marker: window.pageMarker, time: document.querySelector("audio").currentTime})');
    const locked = path.join(chosen, 'locked-replacement.txt');'''),
    ('test/packaged/native.ts', "      assert.equal(latest().path, locked); assert.equal(latest().id, failedSave.id); assert.equal(downloadRows().length, before + 1);", '''      assert.equal(latest().path, locked); assert.equal(latest().id, failedSave.id); assert.equal(downloadRows().length, before + 1);
      const afterRetryMedia = await js<{ marker: number; time: number; paused: boolean }>(tab.contents, '({marker: window.pageMarker, time: document.querySelector("audio").currentTime, paused: document.querySelector("audio").paused})');
      assert.equal(afterRetryMedia.marker, retryMedia.marker); assert.ok(afterRetryMedia.time > retryMedia.time); assert.equal(afterRetryMedia.paused, false);'''),
])
