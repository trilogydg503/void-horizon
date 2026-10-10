import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canPageFullscreen, fullscreenOrigin } from '../../src/main/fullscreen';
import { parseCommand } from '../../src/shared/browser';

test('fullscreen labels use parsed credential-free web origins, never hostile paths or page text', () => {
  assert.equal(fullscreenOrigin('https://example.com/path?token=secret#fragment'), 'https://example.com');
  assert.equal(fullscreenOrigin('http://site.localhost:1234/path'), 'http://site.localhost:1234');
  assert.equal(fullscreenOrigin('https://example.com.attacker.test/'), 'https://example.com.attacker.test');
  for (const input of ['file:///C:/private', 'void://browser/index.html', 'about:blank', 'https://name:secret@example.com/', '<img onerror=alert(1)>'])
    assert.equal(fullscreenOrigin(input), undefined);
  assert.equal(canPageFullscreen(null, true), false);
});
test('fullscreen UI commands are exact window controls with no supplied tab, origin or script', () => {
  for (const action of ['fullscreen-toggle', 'fullscreen-exit']) {
    assert.deepEqual(parseCommand({ action }), { action });
    for (const extra of [{ id: 1 }, { origin: 'https://attacker.test' }, { code: 'alert(1)' }, { open: true }])
      assert.throws(() => parseCommand({ action, ...extra }));
  }
});
