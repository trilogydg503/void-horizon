// Offline audit of shipped rules only; never reads an owner profile or network payload.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { Buffer } from 'node:buffer';
import { TextDecoder } from 'node:util';
import { setTimeout, clearTimeout } from 'node:timers';
import { createRequire } from 'node:module';
import { FiltersEngine, Request } from '@ghostery/adblocker';
import console from 'node:console';
import process from 'node:process';
import { createHash } from 'node:crypto';

const require = createRequire(import.meta.url);
const { loadBaseline } = require('../out/src/main/shield/baseline.js');
const { ENGINE_OPTIONS } = require('../out/src/main/shield/engine-options.js');
const root = fileURLToPath(new URL('../', import.meta.url));
const baseline = await loadBaseline(root);
if (!baseline.ok) throw new Error(baseline.error);
const strict = await loadBaseline(root, { mode: 'strict' });
if (!strict.ok) throw new Error(strict.error);
const { listHeader } = require('../out/src/main/shield/filter-cache.js');
// Optional audit-only download: no profile/cache mutation; same approved sources,
// bounded streaming, HTTPS redirects, timeout and header checks as the maintainer tool.
const latest = process.argv.includes('--latest');
if (latest) {
  for (let i = 0; i < strict.sources.length; i++) {
    const metadata = strict.lists[i];
    const controller = new globalThis.AbortController();
    const timer = setTimeout(() => controller.abort(), 60_000);
    try {
      let address = metadata.url;
      let bytes;
      for (let hop = 0; hop <= 3; hop++) {
        const url = new URL(address);
        if (url.protocol !== 'https:' || url.hostname !== 'easylist.to' || url.port || url.username || url.password) throw new Error('Refused audit source');
        const response = await globalThis.fetch(url, { redirect: 'manual', credentials: 'omit', signal: controller.signal });
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get('location');
          await response.body?.cancel();
          if (!location || hop === 3) throw new Error('Invalid audit redirect');
          address = new URL(location, url).href; continue;
        }
        if (response.status !== 200 || !response.body) throw new Error(`Audit HTTP ${response.status}`);
        const chunks = []; let size = 0;
        for await (const chunk of response.body) {
          size += chunk.byteLength;
          if (size > 16 * 1024 * 1024) { controller.abort(); throw new Error('Oversized audit list'); }
          chunks.push(chunk);
        }
        bytes = Buffer.concat(chunks); break;
      }
      if (!bytes) throw new Error('Missing audit list');
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      const version = listHeader(text, 'Version');
      const count = text.split(/\r?\n/).filter((line) => line.trim() && !line.startsWith('!') && !line.startsWith('[')).length;
      if (!text.startsWith('[Adblock Plus') || listHeader(text, 'Title') !== metadata.title ||
          !version || !/^\d{12}$/.test(version) || version < metadata.version || count < 10_000) throw new Error('Invalid audit list header');
      strict.sources[i] = { ...strict.sources[i], text };
      strict.lists[i] = { ...metadata, version, sha256: createHash('sha256').update(bytes).digest('hex') };
    } finally { clearTimeout(timer); }
  }
}
const balancedSources = strict.sources.filter((_, i) => !strict.lists[i].strictOnly);
const url = 'https://www.youtube.com/watch';
const report = { scope: latest ? 'fresh approved HTTPS sources; validated independently; owner cache untouched' : 'hash-verified bundled rules; owner cache untouched', fetchedAt: latest ? new Date().toISOString() : null, lists: [], modes: [] };
for (const source of strict.sources) {
  const lines = source.text.split(/\r?\n/);
  const rules = lines.filter((line) => !line.startsWith('!') && /(?:^|[|,])(?:www\.|m\.|music\.|tv\.)?youtube\.com(?:[|,#/^]|$)/.test(line));
  const metadata = strict.lists[strict.sources.indexOf(source)];
  report.lists.push({ name: source.name, version: metadata.version, sha256: metadata.sha256, rules, scriptlets: rules.filter((line) => line.includes('+js(')), extended: rules.filter((line) => line.includes('#?#')) });
}
for (const [mode, sources] of [['balanced', balancedSources], ['strict', strict.sources]]) {
  const engine = FiltersEngine.parse(sources.map((source) => source.text).join('\n'), ENGINE_OPTIONS);
  const cosmetics = engine.getCosmeticsFilters({ url, hostname: 'www.youtube.com', domain: 'youtube.com', getExtendedRules: false });
  const matches = engine.matchCosmeticFilters({ url, hostname: 'www.youtube.com', domain: 'youtube.com', getExtendedRules: false });
  const decisions = ['/pagead/ad', '/youtubei/v1/player/ad_break', '/youtubei/v1/player', '/youtubei/v1/next', '/api/stats/ads?x=fixture'].map((route) => {
    const { match, filter } = engine.match(Request.fromRawDetails({ url: `https://www.youtube.com${route}`, sourceUrl: url, type: 'xmlhttprequest' }));
    return { route, blocked: match, rule: filter?.toString() };
  });
  report.modes.push({ mode, styles: cosmetics.styles, scriptsReturned: cosmetics.scripts.length, matchingScriptlets: matches.matches.filter(({ filter, exception }) => filter?.isScriptInject() && !exception).map(({ filter }) => filter.toString()), decisions });
}
await fs.mkdir(path.join(root, 'test-results'), { recursive: true });
await fs.writeFile(path.join(root, `test-results/youtube-rule-audit${latest ? '-latest' : ''}.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
