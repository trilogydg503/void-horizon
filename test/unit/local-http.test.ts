/** BUG-136: an HTTP-only router or other local device fails over HTTPS; offer HTTP only on an explicit click. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { httpFallbackFor, isLocalNetworkHost } from '../../src/main/local-http';
import { parseCommand } from '../../src/shared/browser';

test('BUG-136: local-network hosts are private IPs, loopback, link-local and local names', () => {
  for (const host of ['192.168.88.1', '192.168.0.1', '10.0.0.1', '172.16.0.1', '172.31.255.254', '127.0.0.1', '169.254.1.1',
    '[::1]', '[fd12:3456::1]', '[fe80::1]', 'localhost', 'site.localhost', 'router', 'tplinkwifi.lan', 'nas.local', 'gw.home.arpa', 'box.internal'])
    assert.equal(isLocalNetworkHost(host), true, host);
  for (const host of ['8.8.8.8', '172.32.0.1', '172.15.0.1', '100.64.0.1', '1.1.1.1', 'example.com', 'bank.example', 'local.example.com',
    'lan.example.com', '[2001:db8::1]', '192.168.88.1.example.com'])
    assert.equal(isLocalNetworkHost(host), false, host);
});

test('BUG-136: the owner\'s router address gets an HTTP offer after HTTPS is refused', () => {
  assert.equal(httpFallbackFor('https://192.168.88.1/', 'ERR_CONNECTION_REFUSED'), 'http://192.168.88.1/');
  // Path, query and an explicit port are kept; https's default port becomes http's default port.
  assert.equal(httpFallbackFor('https://192.168.0.1:8080/login.htm?x=1', 'ERR_SSL_PROTOCOL_ERROR'), 'http://192.168.0.1:8080/login.htm?x=1');
  assert.equal(httpFallbackFor('https://tplinkwifi.lan/', 'ERR_CONNECTION_REFUSED'), 'http://tplinkwifi.lan/');
  assert.equal(httpFallbackFor('https://192.168.1.1/', 'ERR_SSL_VERSION_OR_CIPHER_MISMATCH'), 'http://192.168.1.1/');
  assert.equal(httpFallbackFor('https://10.0.0.138/', 'ERR_CONNECTION_TIMED_OUT'), 'http://10.0.0.138/');
  assert.equal(httpFallbackFor('https://[fe80::1]/', 'ERR_CONNECTION_RESET'), 'http://[fe80::1]/');
});

test('BUG-136: no offer for public sites, plain HTTP, unrelated errors or malformed input', () => {
  // A public site with a certificate error must never be one click from plaintext.
  assert.equal(httpFallbackFor('https://example.com/', 'ERR_CERT_AUTHORITY_INVALID'), undefined);
  assert.equal(httpFallbackFor('https://8.8.8.8/', 'ERR_CONNECTION_REFUSED'), undefined);
  assert.equal(httpFallbackFor('http://192.168.88.1/', 'ERR_CONNECTION_REFUSED'), undefined);
  // A certificate error means the device speaks HTTPS; a forged certificate keeps failing closed, even locally.
  for (const code of ['ERR_CERT_AUTHORITY_INVALID', 'ERR_CERT_COMMON_NAME_INVALID', 'ERR_CERT_DATE_INVALID', 'ERR_BAD_SSL_CLIENT_AUTH_CERT'])
    assert.equal(httpFallbackFor('https://192.168.88.1/', code), undefined, code);
  // HTTP cannot fix these.
  for (const code of ['ERR_NAME_NOT_RESOLVED', 'ERR_ADDRESS_UNREACHABLE', 'ERR_INTERNET_DISCONNECTED', 'ERR_ABORTED', 'ERR_BLOCKED_BY_CLIENT', ''])
    assert.equal(httpFallbackFor('https://192.168.88.1/', code), undefined, code);
  for (const url of ['', 'not a url', 'void://browser/index.html', 'file:///C:/x', 'https://user:pass@192.168.88.1/'])
    assert.equal(httpFallbackFor(url, 'ERR_CONNECTION_REFUSED'), undefined, url);
});

test('BUG-136: the trusted UI sends only a tab id; the address is never taken from the UI', () => {
  assert.deepEqual(parseCommand({ action: 'http-fallback', id: 7 }), { action: 'http-fallback', id: 7 });
  for (const value of [{ action: 'http-fallback' }, { action: 'http-fallback', id: 0 }, { action: 'http-fallback', id: '7' },
    { action: 'http-fallback', id: 7, url: 'http://evil.example/' }])
    assert.throws(() => parseCommand(value), /Invalid command/);
});
