import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SiteExceptions } from '../../src/main/shield/exceptions';
import { siteOf } from '../../src/main/shield/site';
import { requestTopUrl } from '../../src/main/shield/source-context';

test('site keys are registrable domains, public-suffix aware', () => {
  assert.equal(siteOf('https://www.example.com/a?b'), 'example.com');
  assert.equal(siteOf('https://news.bbc.co.uk/'), 'bbc.co.uk');
  assert.equal(siteOf('wss://live.example.com/socket'), 'example.com');
  assert.equal(siteOf('http://site.localhost:8080/'), 'site.localhost');
  assert.equal(siteOf('https://WWW.Example.COM/'), 'example.com');
});

test('look-alike and private-suffix hosts never share a site', () => {
  assert.equal(siteOf('https://example.com.attacker.test/'), 'attacker.test');
  assert.notEqual(siteOf('https://alice.github.io/'), siteOf('https://bob.github.io/'));
  assert.equal(siteOf('https://alice.github.io/'), 'alice.github.io');
});

test('IP addresses are their own site; non-web URLs have none', () => {
  assert.equal(siteOf('http://127.0.0.1:3000/'), '127.0.0.1');
  assert.equal(siteOf('http://[::1]/'), '::1');
  for (const url of ['about:blank', 'file:///C:/x', 'void://browser/index.html', 'data:text/html,x', '', 'not a url'])
    assert.equal(siteOf(url), undefined, url);
});

test('exceptions are explicit, reversible and bounded', () => {
  const exceptions = new SiteExceptions();
  assert.equal(exceptions.has('example.com'), false);
  exceptions.set('example.com', true);
  assert.equal(exceptions.has('example.com'), true);
  assert.equal(exceptions.has('attacker.test'), false);
  assert.equal(exceptions.has(undefined), false);
  exceptions.set('example.com', false);
  assert.equal(exceptions.has('example.com'), false);
  for (let i = 0; i < 1000; i += 1) exceptions.set(`site${i}.example`, true);
  assert.throws(() => exceptions.set('one-more.example', true));
  exceptions.set('site1.example', true);
  assert.equal(exceptions.size, 1000);
});

test('requests belong to their top-level document, falling back to the initiator', () => {
  assert.equal(requestTopUrl({ frame: { top: { url: 'https://news.example/article' } } }), 'https://news.example/article');
  assert.equal(requestTopUrl({ frame: null, initiatorOrigin: 'https://sw.example' }), 'https://sw.example');
  assert.equal(requestTopUrl({ frame: { top: { url: '' } }, initiatorOrigin: 'https://i.example' }), 'https://i.example');
  const disposed = { get top(): never { throw new Error('Render frame was disposed'); } };
  assert.equal(requestTopUrl({ frame: disposed, initiatorOrigin: 'https://i.example' }), 'https://i.example');
  assert.equal(requestTopUrl({}), '');
});
