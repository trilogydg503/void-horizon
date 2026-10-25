import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completeBookmark } from '../../src/main/bookmark-completion';

test('bookmark prefixes complete bare hosts, www, schemes and exact saved paths', () => {
  const urls = ['https://www.youtube.com/', 'https://example.com/Watch?v=A#Part'];
  assert.deepEqual(completeBookmark('you', urls), { text: 'youtube.com', url: urls[0] });
  assert.deepEqual(completeBookmark('www.you', urls), { text: 'www.youtube.com', url: urls[0] });
  assert.deepEqual(completeBookmark('https://www.you', urls), { text: 'https://www.youtube.com', url: urls[0] });
  assert.deepEqual(completeBookmark('YOU', urls), { text: 'YOUtube.com', url: urls[0] });
  assert.deepEqual(completeBookmark('example.com/Wa', urls), { text: 'example.com/Watch?v=A#Part', url: urls[1] });
  assert.equal(completeBookmark('example.com/wa', urls), null, 'path casing is significant');
  assert.equal(completeBookmark('tube', urls), null, 'URL prefixes only');
  assert.equal(completeBookmark('https://', urls), null, 'scheme alone is not a destination prefix');
});

test('completion deterministically prefers HTTPS and shorter saved URLs without inventing a root', () => {
  const urls = ['http://example.com/', 'https://example.com/deep/saved', 'https://example.com/short'];
  assert.equal(completeBookmark('ex', urls)?.url, urls[2]);
  assert.deepEqual(completeBookmark('ex', urls), completeBookmark('ex', [...urls].reverse()));
  assert.equal(completeBookmark('http://ex', urls)?.url, urls[0], 'explicit HTTP remains explicit');
  assert.equal(completeBookmark('example.com/short', urls), null, 'no suffix needed');
});

test('hostile and separate-network bookmarks never become predictions', () => {
  for (const input of ['', ' ', 'you tube', 'you\n', 'you\u202e', 'x'.repeat(2049)]) assert.equal(completeBookmark(input, ['https://youtube.com/']), null);
  for (const url of ['javascript:alert(1)', 'file:///secret', 'void://browser/index.html', 'https://user:secret@example.com/', 'http://example.onion/', 'https://sub.example.i2p/', 'not a URL']) {
    assert.equal(completeBookmark('ex', [url]), null, url);
  }
  assert.equal(completeBookmark('https://example.com/', ['https://example.com.attacker.test/'])?.text, undefined, 'never erase an explicitly typed host boundary');
});

test('completion retains a saved port, query, fragment and Unicode punycode authority', () => {
  const url = 'http://www.site.localhost:4321/Case?q=Saved#Part';
  assert.deepEqual(completeBookmark('site.local', [url]), { text: 'site.localhost:4321/Case?q=Saved#Part', url });
  assert.deepEqual(completeBookmark('xn--b', ['https://xn--bcher-kva.example/']), { text: 'xn--bcher-kva.example', url: 'https://xn--bcher-kva.example/' });
});

test('all 5000 saved bookmarks remain searchable, independent of the panel or history', () => {
  const urls = Array.from({ length: 4999 }, (_, i) => `https://host${i}.example/path`);
  urls.push('https://last-bookmark.example/saved');
  assert.equal(completeBookmark('last-b', urls)?.url, urls[4999]);
});
