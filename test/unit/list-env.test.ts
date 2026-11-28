/**
 * BUG-143 part 2: uBlock filters' `!#if` blocks are evaluated for desktop Chromium on every
 * engine: parsed here, deserialized from the parse worker, and the pop-up engine.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHIELD_ENV } from '../../src/main/shield/engine-options';
import { parseOffThread } from '../../src/main/shield/parse-off-thread';
import { popupFilterText } from '../../src/main/shield/popup-filters';
import { HorizonShield } from '../../src/main/shield/shield';

const LIST = [
  '! Title: uBlock filters',
  '||always.example^',
  '!#if env_chromium',
  '||chromium.example^',
  '!#else',
  '||not-chromium.example^',
  '!#endif',
  '!#if env_safari',
  '||safari.example^',
  '!#endif',
  '!#if env_mobile',
  '||mobile.example^',
  '!#endif',
  '!#if !cap_html_filtering',
  '||no-html-filtering.example^',
  '!#endif',
  '!#if cap_html_filtering',
  '||html-filtering.example^',
  '!#endif',
  '!#if ext_ubol',
  '||ubol.example^',
  '!#endif',
  '!#if env_firefox',
  '||popup-firefox.example^$popup',
  '!#endif',
  '!#if env_chromium',
  '||popup-chromium.example^$popup',
  '!#endif',
  '||popup-always.example^$popup',
  '!#if some_future_flag',
  '||unknown-flag.example^',
  '!#endif',
].join('\n');

const BLOCKED = ['always', 'chromium', 'no-html-filtering'];
const ALLOWED = ['not-chromium', 'safari', 'mobile', 'html-filtering', 'ubol', 'unknown-flag'];
const frame = { origin: 'https://news.example', parent: null };
const script = (host: string): Electron.OnBeforeRequestListenerDetails =>
  ({ id: 1, url: `https://${host}.example/a.js`, method: 'GET', resourceType: 'script', referrer: 'https://news.example/', timestamp: 0,
    uploadData: [], webContentsId: 2, frame } as unknown as Electron.OnBeforeRequestListenerDetails);

function assertDesktopChromium(shield: HorizonShield, label: string): void {
  for (const host of BLOCKED) assert.equal(shield.decide(script(host)).action, 'block', `${label}: ${host}`);
  for (const host of ALLOWED) assert.equal(shield.decide(script(host)).action, 'allow', `${label}: ${host}`);
  const popup = (host: string): string => shield.decidePopup(`https://${host}.example/`, 'https://news.example/').action;
  assert.equal(popup('popup-always'), 'block', `${label}: unconditional pop-up rule`);
  assert.equal(popup('popup-chromium'), 'block', `${label}: Chromium pop-up rule`);
  assert.equal(popup('popup-firefox'), 'allow', `${label}: Firefox-only pop-up rule`);
}

test('the environment is desktop Chromium, not uBlock Origin Lite, with no HTML filtering', () => {
  assert.deepEqual(Object.fromEntries(SHIELD_ENV), { env_chromium: true, env_firefox: false, env_safari: false, env_mobile: false,
    cap_html_filtering: false, cap_ipaddress: false, ext_ubol: false });
});

test('!#if blocks follow the environment on a freshly parsed engine', () => {
  assertDesktopChromium(HorizonShield.fromLists([{ name: 'uBlock filters', text: LIST }]), 'parsed');
});

test('!#if blocks follow the environment on engines deserialized from the parse worker', async () => {
  const [parsed] = await parseOffThread([[LIST]]);
  assertDesktopChromium(HorizonShield.fromSerialized(parsed!, ['uBlock filters']), 'deserialized');
});

test('the pop-up rewrite keeps the !#if structure around $popup rules only', () => {
  const { text, count } = popupFilterText(LIST);
  assert.equal(count, 3);
  assert.equal(text, ['!#if env_chromium', '!#else', '!#endif', '!#if env_safari', '!#endif', '!#if env_mobile', '!#endif',
    '!#if !cap_html_filtering', '!#endif', '!#if cap_html_filtering', '!#endif', '!#if ext_ubol', '!#endif',
    '!#if env_firefox', '||popup-firefox.example^$subdocument', '!#endif',
    '!#if env_chromium', '||popup-chromium.example^$subdocument', '!#endif',
    '||popup-always.example^$subdocument', '!#if some_future_flag', '!#endif'].join('\n'));
});
