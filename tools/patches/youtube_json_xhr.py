"""Add bounded native JSON-XHR player consumption and side-by-side package checks."""
from patchlib import apply

apply('youtube_json_xhr', [
    ('src/main/shield/youtube-preload.ts',
     '  return (next: boolean): void => { if (typeof next === \'boolean\') enabled = next; };',
     '''  // Read the actual native JSON response; do not replace XHR/open/send/events.
  if (typeof XMLHttpRequest !== 'undefined') {
    const prototype = XMLHttpRequest.prototype;
    const response = descriptor(prototype, 'response');
    // eslint-disable-next-line @typescript-eslint/unbound-method -- Captured native getters receive the XHR via Reflect.apply.
    const type = descriptor(prototype, 'responseType')?.get;
    // eslint-disable-next-line @typescript-eslint/unbound-method -- Captured native getters receive the XHR via Reflect.apply.
    const url = descriptor(prototype, 'responseURL')?.get;
    // eslint-disable-next-line @typescript-eslint/unbound-method -- Captured native getters receive the XHR via Reflect.apply.
    const state = descriptor(prototype, 'readyState')?.get;
    if (response?.configurable && response.get && type && url && state) {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- Proxy.apply supplies the original native getter receiver.
      define(prototype, 'response', { ...response, get: new Proxy(response.get, {
        apply(target, receiver: XMLHttpRequest, args: []): unknown {
          // Preserve native receiver errors, null while loading, and response identity.
          const value: unknown = apply(target, receiver, args);
          if (enabled) try {
            if (apply(type, receiver, []) === 'json' && apply(state, receiver, []) === 4 && endpoint(apply(url, receiver, []))) return prune(value);
          } catch { /* Native result remains usable if inspection fails. */ }
          return value;
        },
      }) });
    }
  }
  return (next: boolean): void => { if (typeof next === 'boolean') enabled = next; };'''),
    ('test/fixtures/youtube-player.ts',
     "      Promise.all([window.decide('/youtubei/v1/player','${token}-fetch'),window.xhrDecision('${token}-xhr'),",
     '''      window.jsonXhr=(route,tag,reuse)=>new Promise((resolve,reject)=>{const x=reuse||new XMLHttpRequest();
        x.open('GET',route+'?t='+tag);x.responseType='json';const early=x.response;
        x.onload=async()=>{try{const value=x.response;const hasAd=Object.hasOwn(value,'adPlacements');
          if(hasAd)await fetch('/player-slot?t='+tag);await fetch('/video-control?t='+tag);
          let textError='';try{x.responseText;}catch(error){textError=error.name;}
          window.lastXhr=x;resolve({hasAd,early,same:value===x.response,status:x.status,
            header:x.getResponseHeader('content-type'),textError,legitimate:value.streamingData.fixture,caption:value.captions.fixture});
        }catch(error){reject(error);}};x.onerror=()=>reject(Error('fixture XHR failed'));x.send();});
      Promise.all([window.decide('/youtubei/v1/player','${token}-fetch'),window.xhrDecision('${token}-xhr'),
        window.jsonXhr('/youtubei/v1/player','${token}-json-xhr'),'''),
    ('test/youtube/player.ts', "['initial', 'fetch', 'xhr']", "['initial', 'fetch', 'xhr', 'json-xhr']"),
    ('test/packaged/player.ts', "['initial', 'fetch', 'xhr']", "['initial', 'fetch', 'xhr', 'json-xhr']"),
    ('test/youtube/player.ts',
     "    pass('Response metadata/body consumption/captions remain real; unrelated JSON endpoints are untouched');",
     '''    pass('Response metadata/body consumption/captions remain real; unrelated JSON endpoints are untouched');
    // Native Chromium can return different JSON objects across asynchronous reads.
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
    assert.deepEqual(jsonResult, { hasAd: false, early: null, same: nativeIdentity, status: 200, header: 'application/json', textError: 'InvalidStateError', legitimate: 'legitimate', caption: 'caption' });
    assert.equal(fixture.seen('json-preserve'), false); assert.ok(fixture.seen('json-preserve', '/video-control'));
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.jsonXhr('/unrelated','json-unrelated',window.lastXhr)")).hasAd, true);
    assert.ok(fixture.seen('json-unrelated'));
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.jsonXhr('/youtubei/v1/next','json-reuse',window.lastXhr)")).hasAd, false);
    assert.equal(fixture.seen('json-reuse'), false);
    assert.equal(await js(tab.contents, "(()=>{const x=new XMLHttpRequest();x.open('GET','/youtubei/v1/player');x.responseType='json';x.send();x.abort();return x.readyState===0&&x.response===null;})()"), true);
    assert.equal(await js(tab.contents, "(()=>{try{Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype,'response').get.call({});return false;}catch(error){return error instanceof TypeError;}})()"), true);
    pass('native JSON-XHR preserves identity, loading/abort nulls, receiver/text errors, headers and captions; unrelated endpoints and reused requests stay native');'''),
    ('test/youtube/player.ts',
     "assert.ok(fixture.seen('cold-off-xhr'));",
     "assert.ok(fixture.seen('cold-off-xhr')); assert.ok(fixture.seen('cold-off-json-xhr'));"),
    ('test/youtube/player.ts',
     "assert.ok(fixture.seen('off-live'));",
     "assert.ok(fixture.seen('off-live'));\n    assert.equal((await js<{ hasAd: boolean }>(tab.contents, \"window.jsonXhr('/youtubei/v1/player','json-off-live')\")).hasAd, true); assert.ok(fixture.seen('json-off-live'));"),
    ('test/youtube/player.ts',
     "assert.equal(fixture.seen('on-live'), false);",
     "assert.equal(fixture.seen('on-live'), false);\n    assert.equal((await js<{ hasAd: boolean }>(tab.contents, \"window.jsonXhr('/youtubei/v1/player','json-on-live')\")).hasAd, false); assert.equal(fixture.seen('json-on-live'), false);"),
    ('test/packaged/player.ts', "    assert.ok(fixture.seen('packaged-off'));",
     "    assert.ok(fixture.seen('packaged-off'));\n    assert.equal((await tab.contents.executeJavaScript(\"window.jsonXhr('/youtubei/v1/player','packaged-json-off')\") as { hasAd: boolean }).hasAd, true); assert.ok(fixture.seen('packaged-json-off'));"),
    ('test/packaged/player.ts', "    assert.equal(fixture.seen('packaged-on'), false);",
     "    assert.equal(fixture.seen('packaged-on'), false);\n    assert.equal((await tab.contents.executeJavaScript(\"window.jsonXhr('/youtubei/v1/player','packaged-json-on')\") as { hasAd: boolean }).hasAd, false); assert.equal(fixture.seen('packaged-json-on'), false);"),
    ('scripts/package-windows.mjs',
     "const destination = path.join(root, 'release', fixture ? 'fixture' : pkg.version);",
     """const labelArgument = process.argv.find((argument) => argument.startsWith('--build-label='));
const label = labelArgument?.slice('--build-label='.length);
if (label !== undefined && !/^[a-z][a-z0-9-]{0,47}$/.test(label)) throw new Error('Invalid build label; use 1-48 lowercase letters, digits or hyphens, starting with a letter.');
const destination = path.join(root, 'release', label === undefined ? (fixture ? 'fixture' : pkg.version) : `${label}${fixture ? '-fixture' : ''}`);"""),
    ('test/packaged/run.ts',
     "const directory = path.join(ROOT, 'release', pkg.version, 'VOID HORIZON-win32-x64');\nconst exe = path.join(directory, 'VOID HORIZON.exe');\nconst fixture = path.join(ROOT, 'release/fixture/VOID HORIZON-win32-x64/VOID HORIZON.exe');",
     """const labelArgument = process.argv.find((argument) => argument.startsWith('--build-label='));
const label = labelArgument?.slice('--build-label='.length);
if (label !== undefined && !/^[a-z][a-z0-9-]{0,47}$/.test(label)) throw new Error('Invalid build label');
const directory = path.join(ROOT, 'release', label ?? pkg.version, 'VOID HORIZON-win32-x64');
const exe = path.join(directory, 'VOID HORIZON.exe');
const fixture = path.join(ROOT, 'release', label === undefined ? 'fixture' : `${label}-fixture`, 'VOID HORIZON-win32-x64', 'VOID HORIZON.exe');"""),
])
