/** Synthetic boundary probes of the actual production hook; no real YouTube data. */
import vm from 'node:vm';
import { installPlayerPruning } from '../../src/main/shield/youtube-preload';

export async function parityProbes(): Promise<Record<string, boolean>> {
  const context = vm.createContext({ URL });
  vm.runInContext(`window=globalThis; window.top=window; location={origin:'https://www.youtube.com'};
    class Response {
      constructor(url,value){this._url=url;this._value=value;}
      get url(){return this._url;}
      json(){return Promise.resolve(this._value);}
      text(){return Promise.resolve(JSON.stringify(this._value));}
    }
    const player=()=>({videoDetails:{videoId:'fixture0001'},playabilityStatus:{status:'OK'},
      adPlacements:[{fixture:true}],playerAds:[],adSlots:[],captions:{fixture:'keep'}});
    const toggle=(${installPlayerPruning.toString()})(true,location.origin);
    const hasAds=value=>Object.hasOwn(value,'adPlacements');`, context);
  const objectRead = async (route: string, expression = 'player()'): Promise<boolean> =>
    await vm.runInContext(`new Response(location.origin+${JSON.stringify(route)},${expression}).json().then(hasAds)`, context) as boolean;
  const text: string = await vm.runInContext("new Response(location.origin+'/youtubei/v1/player',player()).text()", context) as string;
  return {
    initialAdArrayRemoved: vm.runInContext('window.ytInitialPlayerResponse=player();!hasAds(window.ytInitialPlayerResponse)', context) as boolean,
    playerJsonAdArrayRemoved: !await objectRead('/youtubei/v1/player'),
    nextJsonAdArrayRemoved: !await objectRead('/youtubei/v1/next'),
    // Inspect the returned text outside the page's patched JSON.parse. This establishes
    // that text is unchanged, not that every text consumer bypasses pruning.
    playerResponseTextRetainsAdArray: Object.hasOwn(JSON.parse(text) as object, 'adPlacements'),
    getWatchJsonRetainsAdArray: await objectRead('/youtubei/v1/get_watch'),
    resolveUrlJsonRetainsAdArray: await objectRead('/youtubei/v1/navigation/resolve_url'),
    playlistJsonRetainsAdArray: await objectRead('/playlist'),
    unrelatedJsonRetainsAdArray: await objectRead('/unrelated'),
    disabledPlayerJsonRetainsAdArray: await (async () => { vm.runInContext('toggle(false)', context); return await objectRead('/youtubei/v1/player'); })(),
  };
}
