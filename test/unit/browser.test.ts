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

test('BUG-043: bare dotted words and numbers are searched; real hosts, IPs and explicit addresses open', () => {
  for (const input of ['3.14', '1.5', '1.2.3', 'node.js', 'index.html', 'e.g', 'router.lan', 'nas.local'])
    assert.equal(new URL(resolveAddress(input, 'duckduckgo')).searchParams.get('q'), input, input);
  for (const [input, url] of [['example.com', 'https://example.com/'], ['news.bbc.co.uk', 'https://news.bbc.co.uk/'],
    ['user.github.io', 'https://user.github.io/'], ['foo.zip', 'https://foo.zip/'], ['b\u00fccher.de', 'https://xn--bcher-kva.de/'],
    ['127.0.0.1', 'https://127.0.0.1/'], ['192.168.1.1:8080', 'https://192.168.1.1:8080/'], ['[::1]', 'https://[::1]/'],
    ['localhost', 'https://localhost/'], ['site.localhost:8123', 'https://site.localhost:8123/'],
    ['router.lan/', 'https://router.lan/'], ['nas.local:5000', 'https://nas.local:5000/'], ['http://node.js/', 'http://node.js/']] as const)
    assert.equal(resolveAddress(input, 'duckduckgo'), url, input);
  for (const input of ['3.14.onion', 'node.onion'])
    assert.throws(() => resolveAddress(input, 'duckduckgo'), Error, input);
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
