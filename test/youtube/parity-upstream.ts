/** Research inputs only. No source bodies, filters or scriptlets are shipped/executed. */
import { createHash } from 'node:crypto';

export interface UpstreamPin { id: string; repository: string; revision: string; file: string; sha256: string; kind: 'rules' | 'catalog' | 'resource' | 'integration'; license: string }
const RESOURCES = '6da9b247c3368baa8b4f24cd02046e18702a6527';
const LISTS = '544b8275c5947b3f4a819007216cd776ef98724e';
const ASSETS = 'c98eed42249992fa339ade8952b6d24e52af46a6';
export const UPSTREAM_PINS: readonly UpstreamPin[] = [
  { id: 'catalog', repository: 'brave/adblock-resources', revision: RESOURCES, file: 'filter_lists/list_catalog.json',
    sha256: 'd822848060307363bc3e517d690e961f8c9e393e58e5a2989ecca39aee274fd0', kind: 'catalog', license: 'MPL-2.0' },
  { id: 'ubo-quick-fixes', repository: 'uBlockOrigin/uAssets', revision: ASSETS, file: 'filters/quick-fixes.txt',
    sha256: 'd639d95b7a653943fe5437cac97fa08e7742c10a7225a9ccde3e3416fbd8a556', kind: 'rules', license: 'GPL-3.0' },
  { id: 'ubo-filters', repository: 'uBlockOrigin/uAssets', revision: ASSETS, file: 'filters/filters.txt',
    sha256: '118d32ee30089ed3b8cecb30e63eb884bfd138dabd10d51fb3edcc8ef8acdad0', kind: 'rules', license: 'GPL-3.0' },
  { id: 'brave-unbreak', repository: 'brave/adblock-lists', revision: LISTS, file: 'brave-unbreak.txt',
    sha256: '852e718c3bd73ebdb8024696895e44ebab88cce40c8e6f6a920c9be7360c51a9', kind: 'rules', license: 'MPL-2.0' },
  { id: 'brave-specific', repository: 'brave/adblock-lists', revision: LISTS, file: 'brave-lists/brave-specific.txt',
    sha256: 'f2fa61e972136c51b052cf1e832480cbba22adf03c1210eaff5a654b8e0935a1', kind: 'rules', license: 'MPL-2.0' },
  { id: 'sabr-resource', repository: 'brave/adblock-resources', revision: RESOURCES, file: 'resources/brave-yt-sabr-fix.js',
    sha256: 'f01d379c9c6a43ffb61473ca46d07637fa250bd26005475be856d21050e3b4cc', kind: 'resource', license: 'MPL-2.0' },
  { id: 'owner-renderer', repository: 'brave/brave-core', revision: 'cc92146ef17860a4511f7de658b078128dbaad53',
    file: 'components/cosmetic_filters/renderer/cosmetic_filters_js_render_frame_observer.cc',
    sha256: 'a1951e8e48633f952358be0878da3088349a234a3a766aeb1c33cf82a05cfef7', kind: 'integration', license: 'MPL-2.0' },
];

export function sourceUrl(pin: UpstreamPin): string {
  if (!['brave/adblock-resources', 'brave/adblock-lists', 'brave/brave-core', 'uBlockOrigin/uAssets'].includes(pin.repository)
    || !/^[a-f0-9]{40}$/.test(pin.revision) || !/^[a-zA-Z0-9_./-]+$/.test(pin.file)
    || pin.file.split('/').some((part) => !part || part === '.' || part === '..') || !/^[a-f0-9]{64}$/.test(pin.sha256)) {
    throw new Error('Invalid pinned research source');
  }
  return `https://raw.githubusercontent.com/${pin.repository}/${pin.revision}/${pin.file}`;
}

/** Textual inventory only: conditional rules are NOT evaluated as Brave would evaluate them. */
export function summarizeRules(text: string): { active: Record<string, number>; commented: Record<string, number>; conditionalDirectives: number } {
  const active: Record<string, number> = {}, commented: Record<string, number> = {};
  let conditionalDirectives = 0;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*!#(?:if|else|endif)\b/.test(line)) conditionalDirectives++;
    const match = /^\s*(!\s*)?([^!\s]+)##\+js\(([a-zA-Z0-9_.-]+)(?:\s*[,)]|$)/.exec(line);
    if (!match || !match[2]!.split(',').some((host) => /^(?:www\.|m\.|music\.|tv\.)?youtube\.(?:com|\*)$|^(?:www\.)?youtube-nocookie\.com$/.test(host))) continue;
    const counts = match[1] ? commented : active;
    const name = match[3]!;
    Object.defineProperty(counts, name, { value: (Object.hasOwn(counts, name) ? counts[name]! : 0) + 1, writable: true, enumerable: true, configurable: true });
  }
  return { active, commented, conditionalDirectives };
}

export async function verifyUpstream(pin: UpstreamPin, fetcher: typeof fetch = fetch): Promise<{ id: string; bytes: number; sha256: string; rules?: ReturnType<typeof summarizeRules> }> {
  const url = sourceUrl(pin);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  const limit = 2 * 1024 * 1024;
  try {
    const response = await fetcher(url, { redirect: 'error', credentials: 'omit', signal: controller.signal });
    if (response.status !== 200 || !response.body) throw new Error(`${pin.id}: research HTTP ${response.status}`);
    if (Number(response.headers.get('content-length')) > limit) { await response.body.cancel(); throw new Error(`${pin.id}: oversized research source`); }
    const chunks: Uint8Array[] = []; let length = 0;
    for await (const chunk of response.body) {
      length += chunk.byteLength;
      if (length > limit) { controller.abort(); throw new Error(`${pin.id}: oversized research source`); }
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (sha256 !== pin.sha256) throw new Error(`${pin.id}: pinned SHA-256 mismatch`);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { id: pin.id, bytes: length, sha256, ...(pin.kind === 'rules' ? { rules: summarizeRules(text) } : {}) };
  } finally { clearTimeout(timer); }
}
