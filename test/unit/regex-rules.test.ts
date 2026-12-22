/**
 * BUG-160: a uBlock regex rule ending in a regex option (`ipaddress=/…$/`) must never be read as one
 * big pattern. The 2026-12-22 list did that with `to=com|de|in` and blocked every address with "de".
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { parseOffThread } from '../../src/main/shield/parse-off-thread';
import { engineFilterText, isMisreadRegexRule } from '../../src/main/shield/regex-rules';
import { HorizonShield } from '../../src/main/shield/shield';
import { bundledText } from '../fixtures/list-server';

const ROOT = path.join(__dirname, '..', '..', '..');

/** Verbatim from uBlock filters 202612221550. */
const DE_RULE = String.raw`/^https:\/\/[0-9a-z]{6,12}\.(?:com|de|in)(?:\/[a-z]{2,10}){1,3}(?:\?id=\d+)?$/$script,xhr,3p,match-case,from=~edu|~gov,to=com|de|in,ipaddress=/^64\.120\.116\.15[34]$/`;
const HEADER_RULE = String.raw`/^https?:\/\/[^\/]+\/_fd$/$xhr,1p,strict1p,header=X-Request-Id:/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/`;

function action(shield: HorizonShield, url: string): string {
  return shield.decide({ id: 1, url, resourceType: 'script', referrer: 'https://site.example/', webContentsId: 1 } as unknown as
    Electron.OnBeforeRequestListenerDetails).action;
}

test('only regex rules whose options the engine would misread are recognized', () => {
  for (const line of [DE_RULE, HEADER_RULE, `@@${DE_RULE}`, `${DE_RULE}\r`]) assert.equal(isMisreadRegexRule(line), true, line);
  for (const line of [
    String.raw`/^https:\/\/ads\.example\/x$/`,
    String.raw`/^https:\/\/ads\.example\/x$/$script,third-party`,
    String.raw`/^https:\/\/ads\.example\/(a$|b$)/`,
    String.raw`/^https:\/\/[0-9a-z]{6,12}\.com$/$script,3p,ipaddress=69.41.167.170`,
    '/banner/ads/*$script', '||ads.example^$script', 'example.com##.ad', 'example.com##+js(rpnt, script, /x$/)', '! /a/$script,x=/b$/', '',
  ]) assert.equal(isMisreadRegexRule(line), false, line);
});

test('BUG-160: the 2026-12-22 rule blocks nothing by accident, at startup and through the update worker', async () => {
  const text = ['! Title: uBlock filters', DE_RULE, `@@${HEADER_RULE}`, '||ads.example^', String.raw`/^https:\/\/cdn\.example\/ad[0-9]+\.js$/$script`].join('\n');
  const [parsed] = await parseOffThread([[text]]);
  assert.ok(parsed);
  for (const shield of [HorizonShield.fromLists([{ name: 'ublock-filters', text }]), HorizonShield.fromSerialized(parsed, ['ublock-filters'])]) {
    for (const url of ['https://assets-proxy.anthropic.com/claude-ai/v2/assets/v1/chunk-a.js', 'https://claude.ai/x.js', 'https://nodejs.example/index.js']) {
      assert.equal(action(shield, url), 'allow', url);
    }
    assert.equal(action(shield, 'https://ads.example/index.js'), 'block');
    assert.equal(action(shield, 'https://cdn.example/ad12.js'), 'block', 'ordinary regex rules still work');
  }
});

test('the bundled uBlock filters lose only the misread regex rules', () => {
  const lines = bundledText(ROOT, 'ublock-filters').split('\n');
  const dropped = lines.filter(isMisreadRegexRule);
  assert.ok(dropped.length >= 1, 'the bundled list has rules of this shape');
  for (const line of dropped) assert.match(line, /,(?:ipaddress|header)=/);
  assert.equal(engineFilterText(lines.join('\n')).split('\n').length, lines.length - dropped.length);
});
