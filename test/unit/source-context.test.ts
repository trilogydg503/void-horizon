import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requestSource } from '../../src/main/shield/source-context';

const top = { origin: 'https://site.example', parent: null };
const child = { origin: 'https://site.example', parent: { origin: 'https://parent.example' } };

test('top-level documents have no source', () => {
  assert.equal(requestSource({ resourceType: 'mainFrame', referrer: 'https://r.example/', frame: top }), '');
});

test('subresources use the requesting frame origin, not the referrer', () => {
  assert.equal(requestSource({ resourceType: 'script', referrer: '', frame: top }), 'https://site.example');
  assert.equal(requestSource({ resourceType: 'webSocket', referrer: '', frame: top, initiatorOrigin: 'https://other.example' }), 'https://site.example');
});

test('subframe documents use the parent frame origin', () => {
  assert.equal(requestSource({ resourceType: 'subFrame', referrer: '', frame: child }), 'https://parent.example');
});

test('opaque or missing frames fall back to initiator, then referrer', () => {
  const opaque = { origin: 'null', parent: null };
  assert.equal(requestSource({ resourceType: 'image', referrer: 'https://r.example/', frame: opaque, initiatorOrigin: 'https://init.example' }), 'https://init.example');
  assert.equal(requestSource({ resourceType: 'xhr', referrer: 'https://r.example/x', frame: null, initiatorOrigin: 'null' }), 'https://r.example/x');
  assert.equal(requestSource({ resourceType: 'xhr', referrer: '', frame: undefined }), '');
});

test('non-web origins are never used as a source', () => {
  assert.equal(requestSource({ resourceType: 'image', referrer: '', frame: { origin: 'void://browser', parent: null }, initiatorOrigin: 'file://' }), '');
});

test('a frame that throws on access falls back to the initiator', () => {
  const details = {
    resourceType: 'script', referrer: '', initiatorOrigin: 'https://init.example',
    get frame(): never { throw new Error('Render frame was disposed'); },
  };
  assert.equal(requestSource(details), 'https://init.example');
});
