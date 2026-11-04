import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { installPlayerPruning } from '../../src/main/shield/youtube-preload';
import { isPlayerOrigin } from '../../src/main/shield/youtube-policy';
import { SiteExceptions } from '../../src/main/shield/exceptions';

function page(enabled = true): vm.Context {
  const context = vm.createContext({ URL });
  vm.runInContext(`window = globalThis; window.top = window; location = {origin:'https://www.youtube.com'};
    class Response { constructor(url, value) { this._url=url; this._value=value; } get url() {return this._url;}
      json() { return this._value instanceof Error ? Promise.reject(this._value) : Promise.resolve(this._value); } }
    const toggle = (${installPlayerPruning.toString()})(${enabled}, location.origin, 'full'); // Shared hook mechanics, all fields.
    function player() {return {videoDetails:{videoId:'fixture0001',title:'Video'},playabilityStatus:{status:'OK'},
      adPlacements:[1],playerAds:[2],adSlots:[3],streamingData:{url:'legitimate'},captions:{track:'keep'}};}
    function ads(value) {return ['adPlacements','playerAds','adSlots'].filter(k=>Object.hasOwn(value,k)).length;}`, context);
  return context;
}

test('only exact approved YouTube origins qualify; fixture origins stay loopback-only', () => {
  for (const url of ['https://www.youtube.com/watch', 'https://m.youtube.com/']) assert.equal(isPlayerOrigin(url), true);
  for (const url of ['http://www.youtube.com/', 'https://www.youtube.com:444/', 'https://youtube.com/', 'https://www.youtube.com.attacker.test/', 'https://x@www.youtube.com/', 'https://music.youtube.com/']) assert.equal(isPlayerOrigin(url), false);
  assert.equal(isPlayerOrigin('http://youtube.localhost:123/', ['http://youtube.localhost:123']), true);
  assert.equal(isPlayerOrigin('http://attacker.test/', ['http://attacker.test']), false);
});

test('initial global assignment/get and JSON.parse remove only supported ad arrays', () => {
  const context = page();
  assert.equal(vm.runInContext('window.ytInitialPlayerResponse=player(); ads(window.ytInitialPlayerResponse)', context), 0);
  assert.equal(vm.runInContext("const parsed=JSON.parse(JSON.stringify(player())); ads(parsed)", context), 0);
  assert.equal(vm.runInContext("JSON.stringify([parsed.streamingData,parsed.captions,parsed.videoDetails,parsed.playabilityStatus])", context), '[{"url":"legitimate"},{"track":"keep"},{"videoId":"fixture0001","title":"Video"},{"status":"OK"}]');
  assert.equal(vm.runInContext("JSON.parse('{\"unrelated\":true,\"adPlacements\":[1]}').adPlacements.length", context), 1);
});

test('policy Off, re-enable, repeated SPA globals and revivers retain native semantics', () => {
  const context = page(false);
  assert.equal(vm.runInContext('ads(JSON.parse(JSON.stringify(player())))', context), 3);
  assert.equal(vm.runInContext('toggle(true); window.ytInitialPlayerResponse=player(); ads(window.ytInitialPlayerResponse)', context), 0);
  assert.equal(vm.runInContext('toggle(false); window.ytInitialPlayerResponse=player(); ads(window.ytInitialPlayerResponse)', context), 3);
  assert.equal(vm.runInContext('toggle(true); window.ytInitialPlayerResponse=player(); ads(window.ytInitialPlayerResponse)', context), 0);
  assert.equal(vm.runInContext("JSON.parse('{\"number\":2}',(key,value)=>key==='number'?value*3:value).number", context), 6);
  assert.equal(vm.runInContext("try {JSON.parse('{');false;} catch(error) {error instanceof SyntaxError}", context), true);
});

test('bounded wrapper shapes, accessors, frozen data and cycles are safe', () => {
  const context = page();
  assert.equal(vm.runInContext('ads(JSON.parse(JSON.stringify({playerResponse:player()})).playerResponse)', context), 0);
  assert.equal(vm.runInContext('ads(JSON.parse(JSON.stringify([{playerResponse:player()}]))[0].playerResponse)', context), 0);
  assert.equal(vm.runInContext('ads(JSON.parse(JSON.stringify(Array.from({length:33},()=>player())))[0])', context), 3);
  assert.equal(vm.runInContext("const frozen=Object.freeze(player());window.ytInitialPlayerResponse=frozen;ads(frozen)", context), 3);
  assert.equal(vm.runInContext("let reads=0;const hostile={};Object.defineProperty(hostile,'videoDetails',{get(){reads++;throw Error('getter');}});window.ytInitialPlayerResponse=hostile;window.ytInitialPlayerResponse;reads", context), 0);
  assert.equal(vm.runInContext('const cycle=player();cycle.playerResponse=cycle;window.ytInitialPlayerResponse=cycle;ads(cycle)', context), 0);
});

test('Response.json transforms only same-origin exact player endpoints and checks policy at resolution', async () => {
  const context = page();
  for (const url of ['https://www.youtube.com/youtubei/v1/player?fixture=1', 'https://www.youtube.com/youtubei/v1/next']) {
    assert.equal(await vm.runInContext(`new Response(${JSON.stringify(url)}, player()).json().then(ads)`, context), 0);
  }
  for (const url of ['', 'https://other.test/youtubei/v1/player', 'https://www.youtube.com/youtubei/v1/player/other', 'https://www.youtube.com/data']) {
    assert.equal(await vm.runInContext(`new Response(${JSON.stringify(url)}, player()).json().then(ads)`, context), 3);
  }
  assert.equal(await vm.runInContext("const pending=new Response('https://www.youtube.com/youtubei/v1/player',player()).json();toggle(false);pending.then(ads)", context), 3);
  assert.equal(await vm.runInContext("new Response('https://www.youtube.com/youtubei/v1/player',Error('native')).json().then(()=>false,e=>e.message==='native')", context), true);
});

test('mismatched origin/subframe refuses all page hooks', () => {
  const context = vm.createContext({});
  assert.equal(vm.runInContext(`window=globalThis;window.top={};location={origin:'https://www.youtube.com'};const original=JSON.parse;(${installPlayerPruning.toString()})(true,location.origin);JSON.parse===original`, context), true);
});

test('exception policy observers update once on real changes, tolerate failure and unsubscribe', () => {
  const exceptions = new SiteExceptions(); let updates = 0;
  const remove = exceptions.addObserver(() => { updates++; });
  const throwing = exceptions.addObserver(() => { throw new Error('fixture observer'); });
  exceptions.set('youtube.com', true); exceptions.set('youtube.com', true); assert.equal(updates, 1);
  exceptions.set('youtube.com', false); exceptions.set('youtube.com', false); assert.equal(updates, 2);
  exceptions.set('youtube.com', true); exceptions.clear(); exceptions.clear(); assert.equal(updates, 4);
  remove(); throwing(); exceptions.set('youtube.com', true); assert.equal(updates, 4);
});
