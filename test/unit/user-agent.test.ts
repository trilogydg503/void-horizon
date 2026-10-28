/** BUG-120: websites see the plain Chromium user agent, without app or Electron tokens. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { isStandardUserAgent, standardUserAgent } from '../../src/main/user-agent';

const PLAIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36';

test('the app and Electron tokens are removed and the Chrome version is reduced to its major', () => {
  for (const electron of [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) VOIDHORIZON/0.1.4 Chrome/156.0.8078.48 Electron/45.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) VOIDHORIZON/45.0.0 Chrome/156.0.8078.48 Electron/45.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.8078.48 Electron/45.0.0 Safari/537.36',
  ]) {
    assert.equal(standardUserAgent(electron), PLAIN);
    assert.equal(isStandardUserAgent(electron), false);
  }
  assert.equal(standardUserAgent(PLAIN), PLAIN);
  assert.equal(isStandardUserAgent(PLAIN), true);
});

test('an unrecognized shape is returned unchanged and never reported as standard', () => {
  for (const odd of ['', 'VOIDHORIZON/0.1.4', 'Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/140.0']) {
    assert.equal(standardUserAgent(odd), odd);
    assert.equal(isStandardUserAgent(odd), false);
  }
});
