import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { listenLoopback } from './loopback';

export const PLAYER_SAMPLE = {
  videoDetails: { videoId: 'fixture0001', title: 'Fixture content' }, playabilityStatus: { status: 'OK' },
  adPlacements: [{ fixture: 'pre-roll' }], playerAds: [{ fixture: 'mid-roll' }], adSlots: [{ fixture: 'slot' }],
  streamingData: { fixture: 'legitimate' }, captions: { fixture: 'caption' },
};

export class PlayerFixture {
  readonly requests: { host: string; path: string; token: string }[] = [];
  private port = 0;
  private readonly server = http.createServer((request, response) => {
    const url = new URL(request.url!, `http://${request.headers.host}`);
    const token = url.searchParams.get('t') ?? '';
    this.requests.push({ host: url.hostname, path: url.pathname, token });
    response.setHeader('cache-control', 'no-store');
    if (url.pathname === '/youtubei/v1/player' || url.pathname === '/youtubei/v1/next' || url.pathname === '/unrelated') {
      response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(PLAYER_SAMPLE)); return;
    }
    if (url.pathname === '/player-slot' || url.pathname === '/video-control') { response.end('fixture'); return; }
    response.setHeader('content-type', 'text/html');
    response.setHeader('content-security-policy', "default-src 'self'; script-src 'nonce-fixture'; style-src 'none'; frame-src http://m.youtube.localhost:* http://other.localhost:*; media-src http://cdn.localhost:*");
    const child = url.pathname === '/frame';
    response.end(`<!doctype html><script nonce="fixture">
      window.ytInitialPlayerResponse=${JSON.stringify(PLAYER_SAMPLE)};
      window.firstHasAd=Object.hasOwn(window.ytInitialPlayerResponse,'adPlacements');
      window.pageMarker=Math.random();window.done=false;
      window.popupClicks=0;addEventListener('DOMContentLoaded',()=>document.getElementById('pop').addEventListener('click',()=>{window.popupClicks++;open('/watch?t=popup');}),{once:true});
      if(window.firstHasAd)fetch('/player-slot?t=${token}-initial');
      window.makePlayer=()=>(${JSON.stringify(PLAYER_SAMPLE)});
      window.decide=async(route,tag)=>{const r=await fetch(route+'?t='+tag);const value=await r.json();
        if(Object.hasOwn(value,'adPlacements'))await fetch('/player-slot?t='+tag);
        await fetch('/video-control?t='+tag);return {hasAd:Object.hasOwn(value,'adPlacements'),
          status:r.status,header:r.headers.get('content-type'),bodyUsed:r.bodyUsed,
          legitimate:value.streamingData.fixture,caption:value.captions.fixture};};
      window.xhrDecision=(tag)=>new Promise((resolve,reject)=>{const x=new XMLHttpRequest();
        x.open('GET','/youtubei/v1/player?t='+tag);x.onload=()=>{const value=JSON.parse(x.responseText);
          if(Object.hasOwn(value,'adPlacements'))fetch('/player-slot?t='+tag).then(()=>resolve(true));else resolve(false);};x.onerror=reject;x.send();});
      window.jsonXhr=(route,tag,reuse)=>new Promise((resolve,reject)=>{const x=reuse||new XMLHttpRequest();
        x.open('GET',route+'?t='+tag);x.responseType='json';const early=x.response;
        x.onload=async()=>{try{const value=x.response;const hasAd=Object.hasOwn(value,'adPlacements');
          if(hasAd)await fetch('/player-slot?t='+tag);await fetch('/video-control?t='+tag);
          let textError='';try{x.responseText;}catch(error){textError=error.name;}
          window.lastXhr=x;resolve({hasAd,early,same:value===x.response,status:x.status,
            header:x.getResponseHeader('content-type'),textError,legitimate:value.streamingData.fixture,caption:value.captions.fixture});
        }catch(error){reject(error);}};x.onerror=()=>reject(Error('fixture XHR failed'));x.send();});
      Promise.all([window.decide('/youtubei/v1/player','${token}-fetch'),window.xhrDecision('${token}-xhr'),
        window.jsonXhr('/youtubei/v1/player','${token}-json-xhr'),
        fetch('/youtubei/v1/player/ad_break?t=${token}').catch(()=>null)]).then(()=>window.done=true);
    </script><div class="ytd-watch-flexy"><div class="ytd-watch-next-secondary-results-renderer"><ytd-ad-slot-renderer id="sponsor" class="ytd-watch-next-secondary-results-renderer">Sponsored</ytd-ad-slot-renderer></div></div>
      <button id="legitimate">Video control</button><button id="pop">Popup fixture</button>${child ? '' : `<iframe src="${this.origin('m.youtube.localhost')}/frame?t=${token}-frame"></iframe>`}`);
  });
  origin(host = 'www.youtube.localhost'): string { return `http://${host}:${this.port}`; }
  seen(token: string, route = '/player-slot'): boolean { return this.requests.some((request) => request.token === token && request.path === route); }
  async start(): Promise<void> {
    await listenLoopback(this.server);
    this.port = (this.server.address() as AddressInfo).port;
  }
  async stop(): Promise<void> { this.server.closeAllConnections(); await new Promise<void>((resolve) => this.server.close(() => resolve())); }
}
