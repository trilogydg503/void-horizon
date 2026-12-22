/**
 * Overblocking guard: a filter-list set must leave ordinary web addresses alone.
 *
 * BUG-160 showed that one rule, valid in its own list, can block most of the web once this engine
 * parses it. `regex-rules.ts` removes that known shape; this check is the safety net for the next one.
 * It asks each new engine about a fixed sample of everyday addresses. Nothing is fetched: the engine
 * only decides. A list set that fails is refused, so the lists already in use stay active.
 *
 * The sample is varied on purpose. A runaway rule usually matches a short piece of text (a country
 * code such as "de", a word, a file ending), so common pieces occur in several addresses. One or two
 * blocked samples can be a legitimate new rule and are tolerated: refusing good lists would leave
 * protection out of date. `ordinary-traffic.test.ts` proves both sides on the bundled lists.
 */
import type { HorizonShield } from './shield';

/** The page that asks: `news.example` addresses below are first-party, everything else third-party. */
const PAGE = { origin: 'https://news.example', parent: null };
const TYPES = ['script', 'xhr', 'image', 'stylesheet'] as const;

/** Refuse at this many blocked sample addresses in one engine. */
export const OVERBLOCKING_LIMIT = 3;

export const ORDINARY_ADDRESSES: readonly string[] = Object.freeze([
  // The page's own files.
  'https://news.example/index.js',
  'https://news.example/static/app.js',
  'https://news.example/assets/main.css',
  'https://news.example/images/header.png',
  'https://news.example/media/video/player.js',
  'https://news.example/fonts/inter-regular.woff2',
  'https://news.example/api/v1/articles?page=2',
  'https://news.example/api/user/session',
  'https://news.example/node/1024/comments.json',
  'https://news.example/_next/static/chunks/main-5f2c91ab.js',
  'https://news.example/wp-includes/js/jquery/jquery.min.js',
  'https://news.example/wp-content/themes/modern/style.css',
  'https://news.example/search?q=garden+ideas',
  'https://news.example/download/guide.pdf',
  'https://news.example/login',
  'https://news.example/favicon.ico',
  // Other sites and hosts in many shapes and country domains.
  'https://www.shop.example/en/products/shoes.html',
  'https://cdn.shop.example/catalog/2026/winter/jacket-blue-large.jpg',
  'https://static.garden-ideas.example/js/bundle.js',
  'https://img.travel.example/photos/paris/eiffel-tower.webp',
  'https://api.weather.example/forecast?city=berlin&units=metric',
  'https://maps.city.example/tiles/12/2200/1343.png',
  'https://radio.music.example/live/stream.mp3',
  'https://files.school.example/lessons/history/chapter-3.pdf',
  'https://bank.example/account/overview.js',
  'https://forum.linux.example/viewtopic.php?t=48213',
  'https://recipes.kitchen.example/bread/sourdough.json',
  'https://www.museum.example/exhibitions/index.html',
  'https://www.example.com/scripts/menu.js',
  'https://www.example.net/lib/calendar.min.js',
  'https://www.example.org/docs/readme.txt',
  'https://beispiel.de/dateien/einkaufsliste.js',
  'https://voorbeeld.nl/winkel/fiets.js',
  'https://exemple.fr/boutique/livres.css',
  'https://ejemplo.es/noticias/portada.jpg',
  'https://esempio.it/ricette/pasta.json',
  'https://przyklad.pl/sklep/koszyk.js',
  'https://example.co.uk/library/opening-hours.js',
  'https://example.in/railway/timetable.json',
  'https://example.ru/kniga/oblozhka.png',
  'https://example.com.br/loja/carrinho.js',
  'https://example.co.jp/annai/tokyo.css',
  'https://example.com.au/surf/beach-report.json',
  'https://example.ca/parks/trails.js',
  'https://example.eu/council/agenda.html',
  'https://example.io/projects/editor.js',
  'https://example.tv/series/episode-4.jpg',
  // Region and language bundles: every common country code occurs in at least three samples.
  'https://www.shop.example/regions/ar-at-au-be-br-ca-cc-ch-cl-cn-co-cz-de-dk-es-eu-fi-fr-gr-hu.json',
  'https://static.travel.example/locales/ar-at-au-be-br-ca-cc-ch-cl-cn-co-cz-de-dk-es-eu-fi-fr-gr-hu.js',
  'https://news.example/i18n/ar-at-au-be-br-ca-cc-ch-cl-cn-co-cz-de-dk-es-eu-fi-fr-gr-hu.js',
  'https://www.shop.example/regions/id-in-io-it-jp-kr-me-mx-my-nl-no-nz-pl-pt-ro-ru-se-to-tv-uk-us.json',
  'https://static.travel.example/locales/id-in-io-it-jp-kr-me-mx-my-nl-no-nz-pl-pt-ro-ru-se-to-tv-uk-us.js',
  'https://news.example/i18n/id-in-io-it-jp-kr-me-mx-my-nl-no-nz-pl-pt-ro-ru-se-to-tv-uk-us.js',
  // Real, widely used services that ordinary pages depend on.
  'https://claude.ai/api/organizations',
  'https://assets-proxy.anthropic.com/claude-ai/v2/assets/v1/index.js',
  'https://chatgpt.com/backend-api/conversations',
  'https://github.com/electron/electron/issues',
  'https://avatars.githubusercontent.com/u/9919',
  'https://en.wikipedia.org/wiki/Horizon',
  'https://upload.wikimedia.org/wikipedia/commons/a/a9/Example.jpg',
  'https://www.youtube.com/s/desktop/jsbin/desktop_polymer.vflset/desktop_polymer.js',
  'https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
  'https://fonts.googleapis.com/css2?family=Inter',
  'https://fonts.gstatic.com/s/inter/v18/inter.woff2',
  'https://ajax.googleapis.com/ajax/libs/jquery/3.7.1/jquery.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/lodash.js/4.17.21/lodash.min.js',
  'https://cdn.jsdelivr.net/npm/vue@3/dist/vue.global.js',
  'https://learn.microsoft.com/en-us/windows/',
  'https://archive.org/details/texts',
  'https://openstreetmap.org/node/240109189',
]);

function blocks(shield: HorizonShield, url: string): boolean {
  return TYPES.some((resourceType) => shield.decide({
    id: 1, url, method: 'GET', resourceType, referrer: '', timestamp: 0, uploadData: [], webContentsId: 1, frame: PAGE,
  } as unknown as Electron.OnBeforeRequestListenerDetails).action !== 'allow');
}

/** The sample addresses this engine would block as an ordinary page resource. */
export function blockedOrdinaryAddresses(shield: HorizonShield): string[] {
  return ORDINARY_ADDRESSES.filter((url) => blocks(shield, url));
}

/** Why an engine blocks too much of the ordinary web to be used, or undefined. */
export function overblockingProblem(shield: HorizonShield): string | undefined {
  const blocked = blockedOrdinaryAddresses(shield);
  if (blocked.length < OVERBLOCKING_LIMIT) return undefined;
  return `blocks ordinary web addresses: ${blocked.length} of ${ORDINARY_ADDRESSES.length} samples, such as ${blocked[0]}`;
}
