import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INSPECTOR_CAPACITY, RequestInspector, inspectorRule, inspectorTarget } from '../../src/main/shield/inspector';
import type { RequestDecisionEvent } from '../../src/main/shield/pipeline';
import { parseCommand } from '../../src/shared/browser';

const event = (requestId = 1): RequestDecisionEvent => ({ requestId, webContentsId: 5,
  url: 'https://user:password@token.example.com:8080/token/path?token=secret#secret',
  resourceType: 'xhr', decision: { action: 'block', rule: '||ads.example.com^*/token?secret' }, time: 1234 });

test('inspector omits complete URL details, local hosts, unsupported URLs and private-suffix subdomains', () => {
  assert.equal(inspectorTarget(event().url), 'https://example.com');
  assert.equal(inspectorTarget('https://token.alice.github.io/private'), 'https://alice.github.io');
  assert.equal(inspectorTarget('wss://secret.example.com/token?credential=x'), 'wss://example.com');
  for (const host of ['localhost', 'secret.localhost', '127.0.0.1', '[::1]', 'token'])
    assert.equal(inspectorTarget(`http://${host}:1234/password`), 'http://[local host]');
  for (const raw of ['data:text/plain,password', 'file:///C:/password', 'about:password', 'javascript:password', 'blob:https://example.com/password'])
    assert.equal(inspectorTarget(raw), '[non-web URL]');
  assert.equal(inspectorTarget('password'), '[invalid URL]');
  assert.equal(inspectorTarget('https://example.com/' + 'x'.repeat(9000)), '[URL omitted]');
});

test('only short registrable-hostname engine rules are shown; missing and sensitive rules are explicit', () => {
  assert.deepEqual(inspectorRule('||doubleclick.net^$third-party,script'), { rule: '||doubleclick.net^$third-party,script', ruleStatus: 'available' });
  assert.equal(inspectorRule(undefined).ruleStatus, 'unavailable');
  for (const raw of ['||token.example.com^', '||example.com^*/path?password=x', '/password/', '||example.com^$domain=secret.test', '||127.0.0.1^', '<img onerror=secret>', 'x'.repeat(300)]) {
    assert.deepEqual(inspectorRule(raw), { rule: null, ruleStatus: 'withheld' }, raw);
  }
});

test('capture is opt-in, bounded, detached, pauseable and forgets every detail on close/dispose', () => {
  const inspector = new RequestInspector(false);
  assert.equal(inspector.observe(event(), 5), false); inspector.open();
  for (let i = 0; i < INSPECTOR_CAPACITY + 9; i++) inspector.observe(event(i), 5);
  const snapshot = inspector.state();
  assert.equal(snapshot.entries.length, INSPECTOR_CAPACITY); assert.equal(snapshot.dropped, 9);
  assert.equal(snapshot.entries[0]!.sequence, 209); assert.equal(snapshot.entries.at(-1)!.sequence, 10);
  assert.equal(JSON.stringify(snapshot).includes('secret'), false);
  snapshot.entries[0]!.target = 'tampered'; assert.notEqual(inspector.state().entries[0]!.target, 'tampered');
  inspector.pause(true); assert.equal(inspector.observe(event(300), 5), false);
  inspector.clear(); assert.equal(inspector.state().entries.length, 0); assert.equal(inspector.state().paused, true);
  inspector.pause(false); inspector.observe(event(), 5); inspector.close();
  assert.deepEqual(inspector.state().entries, []); assert.equal(inspector.state().dropped, 0);
  inspector.open(); inspector.observe(event(), 5); inspector.dispose(); inspector.open();
  assert.equal(inspector.state().open, false); assert.equal(inspector.observe(event(), 5), false);
});

test('closed tabs are pruned and separate normal/private inspectors never share entries', () => {
  const normal = new RequestInspector(false), privateInspector = new RequestInspector(true);
  normal.open(); privateInspector.open(); normal.observe(event(), 5); normal.observe(event(), 6);
  privateInspector.observe(event(), 10); normal.retain(new Set([6]));
  assert.deepEqual(normal.state().entries.map((entry) => entry.tabId), [6]);
  assert.deepEqual(privateInspector.state().entries.map((entry) => entry.tabId), [10]);
  assert.equal(privateInspector.state().private, true); privateInspector.close();
  assert.equal(normal.state().entries.length, 1);
});

test('inspector only retains enumerated resource types and every actual policy action', () => {
  const inspector = new RequestInspector(false); inspector.open();
  const decisions: RequestDecisionEvent['decision'][] = [{ action: 'allow' }, { action: 'exception', site: 'secret' },
    { action: 'error-blocked' }, { action: 'error-allowed' }, { action: 'redirect', rule: undefined, redirectURL: 'secret' }];
  for (const decision of decisions) inspector.observe({ ...event(), resourceType: 'token', decision }, 5);
  assert.equal(JSON.stringify(inspector.state()).includes('secret'), false);
  assert.ok(inspector.state().entries.every((entry) => entry.type === 'other'));
  assert.deepEqual(inspector.state().entries.map((entry) => entry.action), ['redirect', 'error-allowed', 'error-blocked', 'exception', 'allow']);
});

test('inspector IPC accepts only exact boolean controls, never owner IDs, URLs or file paths', () => {
  for (const payload of [{ action: 'inspector-open', open: true }, { action: 'inspector-pause', paused: false }, { action: 'inspector-clear' }])
    assert.deepEqual(parseCommand(payload), payload);
  for (const payload of [{ action: 'inspector-open', open: 1 }, { action: 'inspector-pause', paused: 'false' },
    { action: 'inspector-clear', id: 5 }, { action: 'inspector-clear', path: 'C:/secret' }, { action: 'inspector-open', open: true, url: 'https://secret/' }])
    assert.throws(() => parseCommand(payload));
});
