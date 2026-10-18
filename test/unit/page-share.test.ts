import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanShareUrl, mailtoLink, qrPath, shareableUrl, shareTitle, SHARE_TITLE_MAX } from '../../src/main/page-share';

test('only web pages without credentials can be shared; titles are plain bounded text', () => {
  assert.equal(shareableUrl('https://example.com/a?b=1#c'), 'https://example.com/a?b=1#c');
  for (const raw of ['', 'about:blank', 'horizon-viewer://document/abc', 'file:///C:/x', 'javascript:alert(1)', 'https://user:pw@example.com/', 'http://hidden.onion/', `https://example.com/${'x'.repeat(9000)}`])
    assert.equal(shareableUrl(raw), undefined, raw);
  assert.equal(shareTitle(' A\u0007\u202eB \n\t C '), 'A B C');
  assert.equal(shareTitle('x'.repeat(500)).length, SHARE_TITLE_MAX);
});

test('clean links: Amazon product pages, YouTube links and click trackers; nothing else changes', () => {
  assert.equal(cleanShareUrl('https://www.amazon.com/Some-Long-Name/dp/B0ABCDEF12/ref=sr_1_3?crid=X&keywords=y&qid=1&sr=8-3&th=1'), 'https://www.amazon.com/dp/B0ABCDEF12');
  assert.equal(cleanShareUrl('https://www.amazon.co.uk/gp/product/B0ABCDEF12?pf_rd_r=1&psc=1'), 'https://www.amazon.co.uk/dp/B0ABCDEF12');
  assert.equal(cleanShareUrl('https://www.amazon.com/dp/B0ABCDEF12'), undefined);
  assert.equal(cleanShareUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=AbC&pp=ygU&t=42&feature=share'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42');
  assert.equal(cleanShareUrl('https://youtu.be/dQw4w9WgXcQ?si=AbC'), 'https://youtu.be/dQw4w9WgXcQ');
  assert.equal(cleanShareUrl('https://m.youtube.com/watch?v=abc&list=PL1&index=2'), undefined);
  assert.equal(cleanShareUrl('https://news.example/story?id=7&utm_source=x&UTM_Medium=y&fbclid=z#part'), 'https://news.example/story?id=7#part');
  assert.equal(cleanShareUrl('https://shop.example/item?si=keep&ref=keep'), undefined, 'generic si/ref are site parameters, not removed');
  assert.equal(cleanShareUrl('https://evil-amazon.com/dp/B0ABCDEF12?x=1'), undefined, 'look-alike hosts are not treated as Amazon');
  assert.equal(cleanShareUrl('about:blank'), undefined);
});

test('YouTube cleaning preserves search, redirect and embed semantics', () => {
  const cases = [
    ['https://www.youtube.com/results?search_query=ambient+music&si=tracking', 'https://www.youtube.com/results?search_query=ambient+music'],
    ['https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F%3Fx%3D1%26si%3Dkeep&si=tracking', 'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F%3Fx%3D1%26si%3Dkeep'],
    ['https://www.youtube.com/embed/abc?start=30&end=90&autoplay=1&controls=0&si=x#part', 'https://www.youtube.com/embed/abc?start=30&end=90&autoplay=1&controls=0#part'],
    ['https://music.youtube.com/new-route?unknown=one&unknown=two&empty=&feature=share', 'https://music.youtube.com/new-route?unknown=one&unknown=two&empty='],
    ['https://youtu.be/abc?t=42&list=PL1&index=2&unknown=keep&si=x', 'https://youtu.be/abc?t=42&list=PL1&index=2&unknown=keep'],
  ];
  for (const [raw, expected] of cases) assert.equal(cleanShareUrl(raw!), expected, raw);
});

test('YouTube cleaning removes reviewed keys without guessing unknown query semantics', () => {
  assert.equal(cleanShareUrl('https://m.youtube.com/watch?v=abc&start=2&end=8&pp=x&SI=y&utm_source=z&gclid=w#t=2'), 'https://m.youtube.com/watch?v=abc&start=2&end=8#t=2');
  for (const raw of [
    'https://www.youtube.com/results?search_query=ambient+music',
    'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F',
    'https://www.youtube.com/embed/abc?start=30&autoplay=0',
    'https://www.youtube.com/watch?v=abc&future=keep',
    'https://youtu.be/abc?t=30&list=PL1',
    'https://www.youtube.com.attacker.test/results?search_query=x&si=keep&pp=keep&feature=keep',
    'https://notyoutube.com/watch?v=abc&si=keep',
  ]) assert.equal(cleanShareUrl(raw), undefined, raw);
});

test('email links are mailto: only, with an encoded subject and body', () => {
  const link = mailtoLink('<b>A&B</b>\r\nBcc: x@evil.test', 'https://example.com/a?b=1&c=2');
  assert.match(link, /^mailto:\?subject=[^&\r\n]*&body=[^&\r\n]*$/);
  assert.equal(new URL(link).protocol, 'mailto:');
  assert.equal(decodeURIComponent(link.split('&body=')[1]!), 'https://example.com/a?b=1&c=2');
  assert.equal(decodeURIComponent(link.slice('mailto:?subject='.length, link.indexOf('&body='))), '<b>A&B</b> Bcc: x@evil.test');
  assert.equal(mailtoLink('', 'https://example.com/'), 'mailto:?subject=Shared%20page&body=https%3A%2F%2Fexample.com%2F');
});

test('QR codes are generated locally with a quiet zone; overlong links have none', () => {
  const qr = qrPath('https://example.com/');
  assert.ok(qr);
  assert.equal((qr.size - 8 - 21) % 4, 0, 'QR versions are 21 + 4n modules');
  assert.match(qr.path, /^(?:M\d+ \d+h1v1h-1z)+$/);
  assert.match(qr.path, /^M4 4h1v1h-1z/, 'finder pattern starts inside the quiet zone');
  assert.equal(qrPath(`https://example.com/${'x'.repeat(3000)}`), undefined);
});
