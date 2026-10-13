import assert from 'node:assert/strict';
import test from 'node:test';
import { addressScope, exposed, redactEndpoint } from '../sockets/classify';

test('wildcard, loopback and interface addresses are classified (BUG-058)', () => {
  for (const address of ['0.0.0.0', '::', '[::]', '0:0:0:0:0:0:0:0']) assert.equal(addressScope(address), 'wildcard', address);
  for (const address of ['127.0.0.1', '127.8.9.10', '::1', '[::1]', '::ffff:127.0.0.1']) assert.equal(addressScope(address), 'loopback', address);
  for (const address of ['192.168.1.20', '10.0.0.5', 'fe80::1%12', '2001:db8::7', '169.254.3.4']) assert.equal(addressScope(address), 'interface', address);
});

test('only non-loopback endpoints count as exposed, and reports hide interface addresses', () => {
  const endpoints = [
    { protocol: 'tcp' as const, address: '127.0.0.1', port: 4000 },
    { protocol: 'udp' as const, address: '0.0.0.0', port: 5353 },
    { protocol: 'udp' as const, address: '192.168.1.20', port: 61000 },
  ];
  assert.deepEqual(exposed(endpoints).map((endpoint) => endpoint.port), [5353, 61000]);
  assert.deepEqual(redactEndpoint(endpoints[2]!), { protocol: 'udp', port: 61000, scope: 'interface', address: '<interface>' });
  assert.equal(redactEndpoint(endpoints[1]!).address, '0.0.0.0');
});
