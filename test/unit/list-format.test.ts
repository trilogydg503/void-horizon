/** BUG-143 part 2: list header formats and versions (`src/main/shield/list-format.ts`). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { formatProblem, isFilterListText, listFormat, listVersion } from '../../src/main/shield/list-format';

const ROOT = path.join(__dirname, '..', '..', '..');
const bundled = (name: string): string => fs.readFileSync(path.join(ROOT, 'assets/filters', `${name}.txt`), 'utf8');
const ublock = (modified: string): string => `! Title: uBlock filters\n! Expires: 5 days\n! Last modified: ${modified}\n||ads.example^\n`;

test('each bundled list has a format and a 12-digit version', () => {
  const provenance = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/filters/PROVENANCE.json'), 'utf8')) as { lists: { name: string; version: string }[] };
  for (const entry of provenance.lists) {
    const text = bundled(entry.name);
    assert.equal(listFormat(text), entry.name === 'ublock-filters' ? 'ublock' : 'adblock-plus', entry.name);
    assert.equal(listVersion(text), entry.version, `${entry.name}: the app and tools/update_baseline.py agree on the version`);
  }
});

test('uBlock filters is dated by Last modified in UTC, to the minute', () => {
  assert.equal(listVersion(ublock('Sat, 28 Nov 2026 16:29:06 +0000')), '202611281629');
  assert.equal(listVersion(ublock('1 Feb 2027 03:04 UTC')), '202702010304');
  assert.equal(listVersion(ublock('Mon, 01 Mar 2027 00:00:59 GMT')), '202703010000');
  for (const bad of ['Sat, 28 Nov 2026 16:29:06 +0100', 'Sat, 28 Foo 2026 16:29:06 +0000', '32 Nov 2026 16:29 UTC', '28 Nov 2026 24:00 UTC',
    '2026-11-28T16:29:06Z', '28 Nov 2026 16:29'])
    assert.equal(listVersion(ublock(bad)), undefined, bad);
  assert.equal(listVersion('! Title: uBlock filters\n||ads.example^\n'), undefined, 'no date, no version');
  assert.equal(listVersion('! Title: uBlock filters\n! Version: 202701010000\n! Last modified: 1 Feb 2027 03:04 UTC\n'), '202701010000', 'an explicit version wins');
  assert.equal(listVersion('! Title: uBlock filters\n! Version: 2027\n! Last modified: 1 Feb 2027 03:04 UTC\n'), undefined, 'a malformed version is never replaced by the date');
});

test('an Adblock Plus list needs its own Version line; its Last modified never stands in', () => {
  const easylist = bundled('easylist');
  assert.equal(listVersion(easylist.replace(/^! Version: .*$/m, '')), undefined);
  assert.equal(listVersion(easylist.replace(/^! Version: .*$/m, '! Version: 20261128')), undefined);
});

test('a list must keep the format of the copy it replaces', () => {
  const easylist = bundled('easylist');
  const sample = ublock('1 Feb 2027 03:04 UTC');
  assert.equal(formatProblem(easylist, easylist), undefined);
  assert.equal(formatProblem(sample, bundled('ublock-filters')), undefined);
  assert.equal(formatProblem(sample, easylist), 'the list header changed format');
  assert.equal(formatProblem(easylist, sample), 'the list header changed format');
  for (const junk of ['<html>captive portal</html>', '', '﻿[Adblock Plus 2.0]', ' ! Title: x', '!Title: x']) {
    assert.equal(formatProblem(junk, easylist), 'not a filter list', JSON.stringify(junk));
    assert.equal(isFilterListText(junk), false);
  }
});
