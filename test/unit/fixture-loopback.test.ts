import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import test from 'node:test';
import { listenLoopback } from '../fixtures/loopback';

const ROOT = path.join(__dirname, '../../..');

function sources(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.(ts|mjs|js)$/.test(entry.name) ? [full] : [];
  });
}

// BUG-058: a wildcard or host-less bind raises the Windows Firewall prompt and exposes
// fixtures to the network. Every listener in tests and scripts names a loopback address.
test('every test and script server listens on loopback only (BUG-058)', () => {
  const offenders: string[] = [];
  let listeners = 0;
  for (const file of [...sources(path.join(ROOT, 'test')), ...sources(path.join(ROOT, 'scripts'))]) {
    if (file.endsWith('fixture-loopback.test.ts')) continue;
    fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, index) => {
      if (/listenLoopback\(\w/.test(line)) listeners += 1;
      if (!/\.listen\(/.test(line)) return;
      listeners += 1;
      // Only the helper may pass its typed '127.0.0.1' | '::1' host variable.
      const helper = file.endsWith(path.join('fixtures', 'loopback.ts')) && /server\.listen\(port, host,/.test(line);
      if (!(helper || /\.listen\(\w+, '127\.0\.0\.1'|\.listen\(\{[^}]*host: '127\.0\.0\.1'/.test(line)) || /'::'|'0\.0\.0\.0'/.test(line)) {
        offenders.push(`${path.relative(ROOT, file)}:${index + 1}`);
      }
    });
  }
  assert.ok(listeners >= 15, `scan found only ${listeners} listeners; check the scanned paths`);
  assert.deepEqual(offenders, []);
});

async function get(host: string, port: number): Promise<string> {
  return new Promise((resolve, reject) => {
    http.get({ host, port, path: '/' }, (response) => {
      let body = ''; response.on('data', (chunk) => { body += chunk; }); response.on('end', () => resolve(body));
    }).on('error', reject);
  });
}

test('listenLoopback serves one port on 127.0.0.1 and ::1 and closes both (BUG-058)', async () => {
  const server = http.createServer((request, response) => response.end(`via ${request.socket.remoteAddress}`));
  const port = await listenLoopback(server);
  assert.equal((server.address() as net.AddressInfo).address, '127.0.0.1');
  assert.equal(await get('127.0.0.1', port), 'via 127.0.0.1');
  assert.equal(await get('::1', port), 'via ::1');
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await new Promise<void>((resolve) => setTimeout(resolve, 50));
  for (const host of ['127.0.0.1', '::1']) await assert.rejects(get(host, port), { code: 'ECONNREFUSED' }, host);
});
