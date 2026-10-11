"""Compare compatibility with a native unowned control rather than assuming identity."""
from patchlib import apply

apply('youtube_xhr_native_control', [
    ('test/youtube/player.ts',
     '''    const jsonResult = await js(tab.contents, "window.jsonXhr('/youtubei/v1/player','json-preserve')");
    assert.deepEqual(jsonResult, { hasAd: false, early: null, same: true, status: 200, header: 'application/json', textError: 'InvalidStateError', legitimate: 'legitimate', caption: 'caption' });''',
     '''    // Native Chromium can return different JSON objects across asynchronous reads.
    // Establish that behavior independently with no player hook before comparing.
    const nativeControl = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: normal.session } });
    let nativeIdentity: boolean;
    try {
      await nativeControl.webContents.loadURL(`${fixture.origin()}/frame?t=json-native-control`);
      const result = await js<{ same: boolean; hasAd: boolean }>(nativeControl.webContents, "window.jsonXhr('/youtubei/v1/player','json-native-control')");
      assert.equal(result.hasAd, true); assert.ok(fixture.seen('json-native-control'));
      nativeIdentity = result.same;
    } finally { nativeControl.webContents.close(); }
    const jsonResult = await js(tab.contents, "window.jsonXhr('/youtubei/v1/player','json-preserve')");
    assert.deepEqual(jsonResult, { hasAd: false, early: null, same: nativeIdentity, status: 200, header: 'application/json', textError: 'InvalidStateError', legitimate: 'legitimate', caption: 'caption' });'''),
    ('test/youtube/player.ts',
     'initial/fetch/text-XHR ad decisions prevent actual slot requests',
     'initial/fetch/text-XHR/JSON-XHR ad decisions prevent actual slot requests'),
])
