import assert from 'node:assert/strict';
import test from 'node:test';
import { forwardedLaunch, launchTarget, MAX_LAUNCH_TARGET, parseForwardedLaunch } from '../../src/main/launch';

test('the launch target is the first non-switch argument after the app path', () => {
  assert.equal(launchTarget(['electron.exe', 'C:\\Void Horizon', '--user-data-dir=C:\\x', 'example.com'], false), 'example.com');
  assert.equal(launchTarget(['VOID HORIZON.exe', 'https://example.com/'], true), 'https://example.com/');
  assert.equal(launchTarget(['electron.exe', '.', '--original-process-start-time=1'], false), undefined);
  assert.equal(launchTarget(['electron.exe', '.', '-x'], false), undefined);
  assert.equal(launchTarget(['electron.exe', '.', 'x'.repeat(MAX_LAUNCH_TARGET + 1)], false), undefined);
  assert.deepEqual(forwardedLaunch(undefined), {});
  assert.deepEqual(forwardedLaunch('example.com'), { target: 'example.com' });
});

test('forwarded launch data must have an exact shape; anything else only brings the window forward', () => {
  for (const hostile of [null, undefined, 'example.com', ['example.com'], 42, {}, { target: 7 }, { target: '' },
    { target: 'x'.repeat(MAX_LAUNCH_TARGET + 1) }, { target: '--remote-debugging-port=9222' },
    { target: 'example.com', extra: true }, { url: 'example.com' }, Object.create({ target: 'inherited.example' })])
    assert.deepEqual(parseForwardedLaunch(hostile), {}, JSON.stringify(hostile));
  assert.deepEqual(parseForwardedLaunch({ target: 'https://example.com/' }), { target: 'https://example.com/' });
  // Not a URL check: the primary still parses the text exactly like the address bar.
  assert.deepEqual(parseForwardedLaunch({ target: 'hidden.onion' }), { target: 'hidden.onion' });
});
