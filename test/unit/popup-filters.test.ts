/**
 * BUG-141: EasyList `$popup` rules reach a pop-up engine (Ghostery drops them from the main engine).
 * Rewrite rules, then the real bundled lists through the startup path and the list-update worker path.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { parseOffThread } from '../../src/main/shield/parse-off-thread';
import { popupFilterText, popupRule, popupRuleLabel } from '../../src/main/shield/popup-filters';
import { HorizonShield } from '../../src/main/shield/shield';
import { initializeShield } from '../../src/main/shield/startup';
import { bundledText } from '../fixtures/list-server';

const ROOT = path.join(__dirname, '..', '..', '..');
const SITE = 'https://video-site.example/watch/123';

test('popupRule rewrites $popup rules to the pop-up engine type and keeps party/opener options', () => {
  assert.equal(popupRule('||exoclick.com^$popup'), '||exoclick.com^$subdocument');
  assert.equal(popupRule('||ads.example^$popup,third-party'), '||ads.example^$third-party,subdocument');
  assert.equal(popupRule('||ads.example^$popup,domain=a.example|~b.example'), '||ads.example^$domain=a.example|~b.example,subdocument');
  assert.equal(popupRule('@@||ok.example^$popup'), '@@||ok.example^$subdocument');
  assert.equal(popupRule('||ads.example^$script,popup,document'), '||ads.example^$subdocument', 'other content types are dropped');
  assert.equal(popupRule('/fb_hilltopads.php$popup'), '/fb_hilltopads.php$subdocument');
  assert.equal(popupRule('/^https?:\\/\\/ad[0-9]+\\.example\\//$popup'), '/^https?:\\/\\/ad[0-9]+\\.example\\//$subdocument');
  assert.equal(popupRule('  ||spaced.example^$popup  '), '||spaced.example^$subdocument');
  // "Pop-ups opened from these sites" (no address pattern), as EasyList writes them for adult/streaming sites.
  assert.equal(popupRule('$popup,third-party,domain=hentai2read.com|porn-tube-club.com'), '$third-party,domain=hentai2read.com|porn-tube-club.com,subdocument');
});

test('popupRule ignores everything that is not a usable block/allow $popup rule', () => {
  for (const line of [
    '', '! ||comment.example^$popup', '[Adblock Plus 2.0]', '||ads.example^', '||ads.example^$script',
    '||ads.example^$~popup', 'example.com##.ad[href$="popup"]', 'example.com#?#.ad:has-text(popup)',
    '||ads.example^$popup,csp=script-src none', '||ads.example^$popup,redirect=noopjs', '||ads.example^$popup,,third-party',
    '$popup', '$popup,third-party', '$popup,domain=~excluded.example',
  ]) assert.equal(popupRule(line), undefined, JSON.stringify(line));
});

test('popupFilterText counts carried rules and popupRuleLabel shows them as pop-up rules again', () => {
  const result = popupFilterText(['||a.example^$popup', '||b.example^', 'x.example##.ad', '@@||c.example^$popup'].join('\r\n'));
  assert.equal(result.count, 2);
  assert.deepEqual(result.text.split('\n'), ['||a.example^$subdocument', '@@||c.example^$subdocument']);
  assert.equal(popupRuleLabel('||a.example^$subdocument,3p'), '||a.example^$popup,3p');
  assert.equal(popupRuleLabel('||a.example^$frame'), '||a.example^$popup');
  assert.equal(popupRuleLabel(undefined), undefined);
});

test('pop-up rules stay out of ordinary request blocking', () => {
  const shield = HorizonShield.fromLists([{ name: 'fixture', text: '||popads.example^$popup' }]);
  assert.equal(shield.decidePopup('https://popads.example/go', SITE).action, 'block');
  const frame = { id: 1, url: 'https://popads.example/go', method: 'GET', resourceType: 'subFrame', referrer: '', timestamp: 0,
    uploadData: [], webContentsId: 2, frame: { origin: 'https://video-site.example', parent: null } } as unknown as Electron.OnBeforeRequestListenerDetails;
  assert.equal(shield.decide(frame).action, 'allow', 'the rewritten rule never blocks a real subframe');
});

test('bundled EasyList pop-up rules block adult and general pop-up ad servers (startup path)', async () => {
  const easylist = bundledText(ROOT, 'easylist');
  // EasyList had ~2,977 such rules on 2026-11-23. A big drop means they are being lost again.
  assert.ok(popupFilterText(easylist).count > 1000, `only ${popupFilterText(easylist).count} pop-up rules carried`);
  const startup = await initializeShield(ROOT, () => assert.fail('bundled lists must load'));
  assert.ok(startup);
  for (const target of ['https://www.exoclick.com/', 'https://syndication.exosrv.com/splash.php?idzone=1', 'https://juicyads.com/', 'https://hilltopads.net/']) {
    const decision = startup.shield.decidePopup(target, SITE);
    assert.equal(decision.action, 'block', target);
    assert.ok(decision.action === 'block' && decision.rule?.includes('popup'), `${target}: ${JSON.stringify(decision)}`);
  }
  for (const target of ['https://video-site.example/watch/456', 'https://accounts.example/oauth/authorize?client_id=1', 'https://en.wikipedia.org/wiki/Main_Page']) {
    assert.equal(startup.shield.decidePopup(target, SITE).action, 'allow', target);
  }
  // Pattern-less EasyList rules: any third-party pop-up from these sites, while their own pages still open.
  const adult = 'https://hentai2read.com/manga/1/';
  assert.equal(startup.shield.decidePopup('https://unlisted-ad.example/landing', adult).action, 'block');
  assert.equal(startup.shield.decidePopup('https://hentai2read.com/manga/2/', adult).action, 'allow');
});

test('the list-update worker builds the same pop-up engine', async () => {
  const [parsed] = await parseOffThread([[bundledText(ROOT, 'easylist')]]);
  assert.ok(parsed);
  const shield = HorizonShield.fromSerialized(parsed, ['EasyList']);
  assert.equal(shield.decidePopup('https://www.exoclick.com/', SITE).action, 'block');
  assert.equal(shield.decidePopup('https://video-site.example/watch/456', SITE).action, 'allow');
});
