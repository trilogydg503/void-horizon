import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { chosenDestination, destinationKind, downloadSource, placeDownload, reserveDownload, safeDownloadName } from '../../src/main/download-path';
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
  assert.deepEqual(parseCommand({ action: 'download-ask', enabled: true }), { action: 'download-ask', enabled: true });
  for (const payload of [{ action: 'download-ask' }, { action: 'download-ask', enabled: 'true' }, { action: 'download-ask', enabled: true, path: 'C:\\Windows' }, { action: 'download-ask', enabled: false, folder: 'C:\\' }])
    assert.throws(() => parseCommand(payload));
});

test('Save As answers must be drive-letter paths in existing folders; names are made safe', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-save-as-'));
  const real = fs.realpathSync(root);
  assert.deepEqual(chosenDestination(path.join(root, 'report.txt')), { folder: real, name: 'report.txt', renamed: false });
  assert.deepEqual(chosenDestination(path.join(root, 'evil.txt:Zone.Identifier')), { folder: real, name: 'evil.txt_Zone.Identifier', renamed: true });
  assert.equal(chosenDestination(path.join(root, 'sub', '..', 'CON.txt')).name, '_CON.txt');
  for (const bad of ['', 'report.txt', '..\\report.txt', '\\\\server\\share\\report.txt', '\\\\?\\C:\\report.txt', '\\\\.\\PhysicalDrive0',
    path.join(root, 'missing', 'report.txt'), path.join(root, 'bell\u0007.txt'), `C:\\${'x'.repeat(5000)}`])
    assert.throws(() => chosenDestination(bad), Error, bad);
});

test('placing a finished download never overwrites without consent and keeps the Windows zone marking', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-place-'));
  const staging = path.join(root, 'staging'); const target = path.join(root, 'target');
  fs.mkdirSync(staging); fs.mkdirSync(target);
  const zone = '[ZoneTransfer]\r\nZoneId=3\r\n';
  const stage = (name: string, body: string): string => {
    const file = path.join(staging, name); fs.writeFileSync(file, body); fs.writeFileSync(`${file}:Zone.Identifier`, zone); return file;
  };
  const zoneOf = (file: string): string => fs.readFileSync(`${file}:Zone.Identifier`, 'utf8');
  fs.writeFileSync(path.join(target, 'report.txt'), 'owner file');
  // Same volume without consent: the file moves under a numbered name; the owner's file stays.
  const linked = placeDownload(stage('Unconfirmed 1.vhpart', 'one'), target, 'report.txt', false);
  assert.deepEqual([path.basename(linked.path), linked.replaced, linked.zoneKept], ['report (1).txt', false, true]);
  assert.equal(fs.readFileSync(path.join(target, 'report.txt'), 'utf8'), 'owner file');
  assert.equal(zoneOf(linked.path), zone);
  // Cross-volume path: exclusive copy, zone marking checked, source removed.
  const copied = placeDownload(stage('Unconfirmed 2.vhpart', 'two'), target, 'report.txt', false, true);
  assert.deepEqual([path.basename(copied.path), copied.replaced, copied.zoneKept], ['report (2).txt', false, true]);
  assert.equal(zoneOf(copied.path), zone);
  assert.deepEqual(fs.readdirSync(staging), []);
  // Windows' overwrite prompt confirmed: only then is a regular file replaced.
  for (const copy of [false, true]) {
    const replaced = placeDownload(stage('Unconfirmed 3.vhpart', `three ${copy}`), target, 'report.txt', true, copy);
    assert.deepEqual([path.basename(replaced.path), replaced.replaced, replaced.zoneKept], ['report.txt', true, true]);
    assert.equal(fs.readFileSync(replaced.path, 'utf8'), `three ${copy}`);
    assert.equal(zoneOf(replaced.path), zone);
  }
  assert.deepEqual(fs.readdirSync(staging), []);
  fs.mkdirSync(path.join(target, 'folder.txt'));
  const source = stage('Unconfirmed 4.vhpart', 'four');
  assert.throws(() => placeDownload(source, target, 'folder.txt', true), /no longer a regular file/);
  assert.equal(fs.readFileSync(source, 'utf8'), 'four'); // nothing lost on refusal
  const fresh = placeDownload(source, target, 'new.txt', true); // the confirmed file vanished meanwhile
  assert.deepEqual([path.basename(fresh.path), fresh.replaced], ['new.txt', false]);
  assert.deepEqual([destinationKind(target, 'new.txt'), destinationKind(target, 'folder.txt'), destinationKind(target, 'absent.txt')], ['file', 'other', 'absent']);
});
