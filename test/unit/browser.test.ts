import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveAddress } from '../../src/main/address';
import { isAllowedTopLevelNavigation, isAllowedSubframeNavigation } from '../../src/main/navigation-policy';
import { parseCommand } from '../../src/shared/browser';

test('address submission prefers HTTPS and only searches on explicit submission', () => {
  assert.equal(resolveAddress('example.com/a?q=hello', 'duckduckgo'), 'https://example.com/a?q=hello');
  assert.equal(resolveAddress('localhost:8123', 'duckduckgo'), 'https://localhost:8123/');
  assert.equal(resolveAddress('http://site.localhost:8123/a', 'bing'), 'http://site.localhost:8123/a');
  assert.equal(new URL(resolveAddress('two words & symbols', 'bing')).searchParams.get('q'), 'two words & symbols');
  assert.equal(new URL(resolveAddress('two words', 'duckduckgo')).hostname, 'duckduckgo.com');
  assert.equal(resolveAddress('', 'bing'), 'about:blank');
});

test('special networks and unsupported schemes never become clear-web navigation or search', () => {
  for (const input of ['site.onion', 'site.i2p/path', 'https://site.onion./', 'http://sub.site.i2p:80/', 'search site.onion', 'file:///C:/a', 'javascript:alert(1)', 'void://browser/index.html', 'https://user:password@example.com/', 'http://bad:port/'])
    assert.throws(() => resolveAddress(input, 'duckduckgo'), Error, input);
  for (const url of ['https://site.onion/', 'http://sub.site.i2p./']) {
    assert.equal(isAllowedTopLevelNavigation(url), false);
    assert.equal(isAllowedSubframeNavigation(url), false);
  }
  assert.equal(isAllowedTopLevelNavigation('https://site.onion.attacker.test/'), true);
});

test('privileged command payloads are bounded and exact', () => {
  for (const payload of [null, [], 'new-tab', {}, { action: 'close', id: -1 }, { action: 'close', id: 1.2 }, { action: 'new-tab', extra: true }, { action: 'navigate', input: 'x'.repeat(4097) }, { action: 'search-provider', provider: 'attacker' },
    { action: 'shield-site', id: 1 }, { action: 'shield-site', id: 1, enabled: 'yes' }, { action: 'shield-site', id: 0, enabled: true },
    { action: 'shield-site', id: 1, enabled: true, site: 'example.com' }, { action: 'shield-panel', open: 1 }, { action: 'shield-panel' }, { action: 'shield-mode', mode: 'off' },
    { action: 'shield-mode', mode: 'strict', url: 'https://attacker.example/' }, { action: 'shield-mode' }])
    assert.throws(() => parseCommand(payload));
  assert.deepEqual(parseCommand({ action: 'close', id: 1 }), { action: 'close', id: 1 });
  assert.deepEqual(parseCommand({ action: 'navigate', input: 'hello' }), { action: 'navigate', input: 'hello' });
  assert.deepEqual(parseCommand({ action: 'shield-site', id: 2, enabled: false }), { action: 'shield-site', id: 2, enabled: false });
  assert.deepEqual(parseCommand({ action: 'shield-panel', open: true }), { action: 'shield-panel', open: true });
  for (const mode of ['balanced', 'strict']) assert.deepEqual(parseCommand({ action: 'shield-mode', mode }), { action: 'shield-mode', mode });
});
