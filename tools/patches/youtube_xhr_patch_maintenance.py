"""Keep the primary patch idempotent after native compatibility/lint refinements."""
from patchlib import apply

baseline = '''    // Native Chromium can return different JSON objects across asynchronous reads.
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
    assert.deepEqual(jsonResult, { hasAd: false, early: null, same: nativeIdentity, status: 200, header: 'application/json', textError: 'InvalidStateError', legitimate: 'legitimate', caption: 'caption' });'''

apply('youtube_xhr_patch_maintenance', [
    ('tools/patches/youtube_json_xhr.py',
     "      define(prototype, 'response', { ...response, get: new Proxy(response.get, {",
     "      // eslint-disable-next-line @typescript-eslint/unbound-method -- Proxy.apply supplies the original native getter receiver.\n      define(prototype, 'response', { ...response, get: new Proxy(response.get, {"),
    ('tools/patches/youtube_json_xhr.py',
     '''    const jsonResult = await js(tab.contents, "window.jsonXhr('/youtubei/v1/player','json-preserve')");
    assert.deepEqual(jsonResult, { hasAd: false, early: null, same: true, status: 200, header: 'application/json', textError: 'InvalidStateError', legitimate: 'legitimate', caption: 'caption' });''', baseline),
])
