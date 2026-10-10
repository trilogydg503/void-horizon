import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { downloadSource, reserveDownload, safeDownloadName } from '../../src/main/download-path';
import { parseCommand } from '../../src/shared/browser';

test('Windows download labels cannot select paths, ADS, device names or spoof extensions', () => {
  for (const input of ['../CON.txt', 'C:\\escape.exe:evil', 'LPT1.txt', 'COM¹.exe', 'name\u202etxt.exe', 'a\x00b', '...', ' ', '<img src=x onerror=alert(1)>.txt', 'x'.repeat(500) + '.exe']) {
    const name = safeDownloadName(input);
    assert.ok(name.length > 0 && name.length <= 220);
    assert.doesNotMatch(name, /[<>:"/\\|?*\p{Cc}\p{Cf}]/u);
    assert.doesNotMatch(name, /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i);
    assert.equal(path.win32.basename(name), name);
    assert.equal(safeDownloadName(name), name);
  }
  assert.ok(safeDownloadName('x'.repeat(500) + '.exe').endsWith('.exe'));
});

test('exclusive download reservation preserves existing files and stays inside the folder', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-download-path-'));
  const existing = path.join(root, 'report.txt'); fs.writeFileSync(existing, 'owner file');
  const first = reserveDownload(root, 'report.txt');
  const second = reserveDownload(root, 'report.txt');
  assert.notEqual(first, second); assert.notEqual(first, existing);
  assert.equal(fs.readFileSync(existing, 'utf8'), 'owner file');
  assert.equal(path.dirname(reserveDownload(root, '../../escape.txt')), root);
  assert.throws(() => reserveDownload(existing, 'test.txt'));
});

test('download source labels redact secrets; commands never accept a URL or filesystem path', () => {
  assert.equal(downloadSource('https://user:password@example.com/a?token=secret#private'), 'https://example.com/a');
  for (const action of ['download-cancel', 'download-retry', 'download-reveal']) {
    assert.deepEqual(parseCommand({ action, id: 1 }), { action, id: 1 });
    for (const payload of [{ action, id: -1 }, { action, id: 1, path: 'C:\\a.exe' }, { action, id: 1, url: 'file:///C:/a' }]) assert.throws(() => parseCommand(payload));
  }
  assert.deepEqual(parseCommand({ action: 'downloads-panel', open: true }), { action: 'downloads-panel', open: true });
  assert.throws(() => parseCommand({ action: 'downloads-panel', open: 'true' }));
});
