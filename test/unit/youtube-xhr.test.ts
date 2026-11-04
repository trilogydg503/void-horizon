import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { installPlayerPruning } from '../../src/main/shield/youtube-preload';

function page(): vm.Context {
  const context = vm.createContext({ URL });
  vm.runInContext(`window=globalThis;window.top=window;location={origin:'https://www.youtube.com'};
    class Response {json(){return Promise.resolve(null);}get url(){return '';}}
    class XMLHttpRequest {
      #value=null;#url='';#type='json';#state=0;
      prepare(value,url,type='json',state=4){this.#value=value;this.#url=url;this.#type=type;this.#state=state;}
      get response(){return this.#state===4?this.#value:null;}
      get responseURL(){return this.#url;}get responseType(){return this.#type;}get readyState(){return this.#state;}
      open(){}send(){}abort(){this.#state=0;this.#value=null;}
    }
    const constructorBefore=XMLHttpRequest,openBefore=XMLHttpRequest.prototype.open,sendBefore=XMLHttpRequest.prototype.send;
    const before=Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype,'response');
    const toggle=(${installPlayerPruning.toString()})(true,location.origin,'full'); // Shared hook mechanics, all fields.
    function player(){return {videoDetails:{videoId:'fixture0001'},playabilityStatus:{status:'OK'},adPlacements:[1],playerAds:[2],adSlots:[3],captions:{keep:true}};}
    function count(value){return ['adPlacements','playerAds','adSlots'].filter(key=>Object.hasOwn(value,key)).length;}
    const x=new XMLHttpRequest();`, context);
  return context;
}

test('JSON-XHR restricts pruning to native completed JSON and exact same-origin endpoints', () => {
  const context = page();
  for (const path of ['/youtubei/v1/player', '/youtubei/v1/next?fixture=1']) {
    assert.equal(vm.runInContext(`x.prepare(player(),'https://www.youtube.com${path}');count(x.response)`, context), 0);
  }
  for (const url of ['', 'https://other.test/youtubei/v1/player', 'https://www.youtube.com/data', 'https://www.youtube.com/youtubei/v1/player/other']) {
    assert.equal(vm.runInContext(`x.prepare(player(),${JSON.stringify(url)});count(x.response)`, context), 3);
  }
  assert.equal(vm.runInContext("x.prepare(player(),'https://www.youtube.com/youtubei/v1/player','text');count(x.response)", context), 3);
  assert.equal(vm.runInContext("x.prepare(null,'https://www.youtube.com/youtubei/v1/player');x.response===null", context), true);
  assert.equal(vm.runInContext("x.prepare({adPlacements:[1]},'https://www.youtube.com/youtubei/v1/player');x.response.adPlacements.length", context), 1);
});

test('JSON-XHR preserves getter identity semantics, native receiver errors and request methods', () => {
  const context = page();
  assert.equal(vm.runInContext("x.prepare(player(),'https://www.youtube.com/youtubei/v1/player');const value=x.response;value===x.response&&value.captions.keep", context), true);
  assert.equal(vm.runInContext("constructorBefore===XMLHttpRequest&&openBefore===XMLHttpRequest.prototype.open&&sendBefore===XMLHttpRequest.prototype.send", context), true);
  assert.equal(vm.runInContext("const after=Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype,'response');after.configurable===before.configurable&&after.enumerable===before.enumerable&&after.set===before.set", context), true);
  assert.equal(vm.runInContext("try{Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype,'response').get.call({});false;}catch(error){error instanceof TypeError;}", context), true);
  assert.equal(vm.runInContext("x.prepare(player(),'https://www.youtube.com/youtubei/v1/player','json',3);x.response===null", context), true);
  assert.equal(vm.runInContext('x.abort();x.response===null', context), true);
});

test('JSON-XHR consumes current policy, preserves frozen values and supports request reuse', () => {
  const context = page();
  assert.equal(vm.runInContext("x.prepare(player(),'https://www.youtube.com/youtubei/v1/player');toggle(false);count(x.response)", context), 3);
  assert.equal(vm.runInContext('toggle(true);count(x.response)', context), 0);
  assert.equal(vm.runInContext("x.prepare(player(),'https://www.youtube.com/youtubei/v1/player');toggle(false);count(x.response)", context), 3);
  assert.equal(vm.runInContext("toggle(true);x.prepare(Object.freeze(player()),'https://www.youtube.com/youtubei/v1/player');count(x.response)", context), 3);
  assert.equal(vm.runInContext("x.prepare(player(),'https://www.youtube.com/unrelated');count(x.response)", context), 3);
  assert.equal(vm.runInContext("x.prepare(player(),'https://www.youtube.com/youtubei/v1/next');count(x.response)", context), 0);
});
