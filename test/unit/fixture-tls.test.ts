import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fixtureCertificateMatches, generateFixtureTls, TLS_HOSTS } from '../fixtures/tls';

test('test TLS trust requires the exact signed leaf, hostname and valid time without OS trust changes', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-tls-unit-'));
  const tls = generateFixtureTls(directory, 'good'), rogue = generateFixtureTls(directory, 'rogue');
  for (const host of TLS_HOSTS) assert.equal(fixtureCertificateMatches(tls, host, tls.cert), true);
  for (const host of ['other.localhost', 'site.localhost.attacker.test', 'SITE.localhost', 'example.com'])
    assert.equal(fixtureCertificateMatches(tls, host, tls.cert), false);
  for (const pem of [rogue.cert, tls.ca, 'not a certificate']) assert.equal(fixtureCertificateMatches(tls, 'site.localhost', pem), false);
  assert.equal(fixtureCertificateMatches({ ...tls, ca: rogue.ca }, 'site.localhost', tls.cert), false);
  for (const time of [0, Date.now() + 7 * 86400_000]) assert.equal(fixtureCertificateMatches(tls, 'site.localhost', tls.cert, time), false);
});
