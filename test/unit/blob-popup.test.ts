import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventEmitter } from 'node:events';
import { setImmediate as nextTurn } from 'node:timers/promises';
import type { BaseWindow, WebContents } from 'electron';
import type { WebFrameMain } from 'electron';
import { blobPopupCandidate, guardBlobPopup, ownedBlobInitiator } from '../../src/main/blob-popup';

test('candidate syntax is bounded to web-origin blobs without accepting malformed, opaque or privileged schemes', () => {
  assert.equal(blobPopupCandidate('blob:https://cdn.example/id'), true);
  for (const url of ['', 'not a URL', 'http://[', 'https://cdn.example/', 'blob:null/id', 'blob:file:///id', 'blob:https://hidden.onion/id'])
    assert.equal(blobPopupCandidate(url), false, url);
});

test('blob admission binds the URL to the actual owned live initiating frame', () => {
  const top = {} as WebFrameMain;
  const child = { detached: false, top, origin: 'https://cdn.example' } as WebFrameMain;
  assert.equal(ownedBlobInitiator('blob:https://cdn.example/id', child, top), true);
  assert.equal(ownedBlobInitiator('blob:https://site.example/id', child, top), false, 'another owned origin is insufficient');
  assert.equal(ownedBlobInitiator('blob:https://cdn.example/id', { ...child, top: {} } as WebFrameMain, top), false, 'another tab is insufficient');
  assert.equal(ownedBlobInitiator('blob:https://cdn.example/id', { ...child, detached: true } as WebFrameMain, top), false);
  for (const frame of [null, undefined, { ...child, origin: 'null' } as WebFrameMain])
    assert.equal(ownedBlobInitiator('blob:https://cdn.example/id', frame, top), false);
  for (const url of ['blob:null/id', 'blob:file:///id', 'file:///x', 'javascript:alert(1)', 'blob:https://cdn.example.attacker.test/id'])
    assert.equal(ownedBlobInitiator(url, child, top), false, url);
  const gone = { get detached(): boolean { throw new Error('frame disappeared'); } } as WebFrameMain;
  assert.equal(ownedBlobInitiator('blob:https://cdn.example/id', gone, top), false);
});

function fixture(): { guest: EventEmitter & { session: object; isDestroyed: () => boolean; close: () => void }; opener: EventEmitter & { mainFrame: WebFrameMain; session: object; isDestroyed: () => boolean }; owner: EventEmitter & { isDestroyed: () => boolean }; frame: WebFrameMain; decisions: boolean[]; adopted: () => number } {
  const top = {} as WebFrameMain, session = {};
  const frame = { top, origin: 'https://cdn.example', detached: false } as WebFrameMain;
  let destroyed = false, adopted = 0;
  const guest = Object.assign(new EventEmitter(), { session, isDestroyed: () => destroyed,
    close: (): void => { destroyed = true; guest.emit('destroyed'); } });
  const opener = Object.assign(new EventEmitter(), { mainFrame: top, session, isDestroyed: () => false });
  const owner = Object.assign(new EventEmitter(), { isDestroyed: () => false });
  const decisions: boolean[] = [];
  guardBlobPopup(guest as unknown as WebContents, opener as unknown as WebContents, owner as unknown as BaseWindow,
    'blob:https://cdn.example/id', () => { adopted++; }, (allowed) => { decisions.push(allowed); });
  return { guest, opener, owner, frame, decisions, adopted: () => adopted };
}

test('first native navigation admits once and removes temporary lifecycle listeners', () => {
  const f = fixture();
  const event = { defaultPrevented: false, isMainFrame: true, url: 'blob:https://cdn.example/id', initiator: f.frame,
    preventDefault: () => assert.fail('valid navigation canceled') };
  f.guest.emit('will-frame-navigate', event);
  f.guest.emit('will-frame-navigate', event);
  assert.deepEqual(f.decisions, [true]); assert.equal(f.adopted(), 1);
  assert.deepEqual(f.guest.eventNames(), []); assert.deepEqual(f.opener.eventNames(), []); assert.deepEqual(f.owner.eventNames(), []);
});

test('missing, mismatched, canceled and stale navigation evidence rejects without adoption and closes after the observer', async () => {
  for (const mutation of [
    { initiator: null }, { url: 'blob:https://cdn.example/different' }, { isMainFrame: false }, { defaultPrevented: true },
  ]) {
    const f = fixture(); let prevented = false;
    f.guest.emit('will-frame-navigate', { defaultPrevented: false, isMainFrame: true, url: 'blob:https://cdn.example/id', initiator: f.frame,
      preventDefault: () => { prevented = true; }, ...mutation });
    assert.equal(prevented, true); assert.equal(f.adopted(), 0); assert.deepEqual(f.decisions, [false]);
    assert.equal(f.guest.isDestroyed(), false, 'teardown deferred outside native callback');
    await nextTurn(); assert.equal(f.guest.isDestroyed(), true);
    assert.deepEqual(f.opener.eventNames(), []); assert.deepEqual(f.owner.eventNames(), []);
  }
});

test('opener destruction, owner close and failed initial load cancel pending candidates and clean hooks', async () => {
  for (const event of ['opener', 'owner', 'failed']) {
    const f = fixture();
    if (event === 'opener') f.opener.emit('destroyed');
    else if (event === 'owner') f.owner.emit('closed');
    else f.guest.emit('did-fail-load');
    await nextTurn();
    assert.deepEqual(f.decisions, [false]); assert.equal(f.adopted(), 0); assert.equal(f.guest.isDestroyed(), true);
    assert.deepEqual(f.guest.eventNames(), []); assert.deepEqual(f.opener.eventNames(), []); assert.deepEqual(f.owner.eventNames(), []);
  }
});
