"""BUG-128: source-only report of what player data said, to separate a server refusal from a later player decision.

Fixed categories and integers only. Packaged builds and flagless source runs pass reporting=false and do no extra work.
"""
from patchlib import apply

PRELOAD = 'src/main/shield/youtube-preload.ts'
POLICY = 'src/main/shield/youtube-policy.ts'
COSMETICS = 'src/main/shield/cosmetics.ts'
UNIT = 'test/unit/youtube-variants.test.ts'
NATIVE = 'test/youtube/variants.ts'
PLAYER = 'test/youtube/player.ts'

apply('BUG-128 playability diagnostic', [
    # Page hooks: observe before any removal, on every arm and with the checkbox off.
    (PRELOAD,
     r'''/** Must be self-contained: Electron serializes this function into the page world. */
export function installPlayerPruning(initiallyEnabled: boolean, expectedOrigin: string, variant = 'full'): (next: boolean | 'counts') => unknown {''',
     r'''type PlayerControl = boolean | 'counts' | 'playability' | 'player';

/** Must be self-contained: Electron serializes this function into the page world. */
export function installPlayerPruning(initiallyEnabled: boolean, expectedOrigin: string, variant = 'full', reporting = false): (next: PlayerControl) => unknown {'''),
    (PRELOAD,
     r'''  const player = (value: unknown, surface: number): void => {
    if (onlySurface !== -1''',
     r'''  // BUG-128 source-only report; order matches PLAYABILITY_STATUSES in youtube-policy.ts. No page text is kept.
  const statuses = ['OK', 'UNPLAYABLE', 'ERROR', 'LOGIN_REQUIRED', 'CONTENT_CHECK_REQUIRED', 'AGE_CHECK_REQUIRED', 'LIVE_STREAM_OFFLINE'];
  const keys = Object.keys;
  const observed = new WeakSet<object>();
  const statusCounts = new Array<number>(fields.length * (statuses.length + 1)).fill(0);
  const enforcementCounts = [0, 0, 0];
  const statusIndex = (status: string): number => { const index = statuses.indexOf(status); return index === -1 ? statuses.length : index; };
  const named = (value: unknown): boolean => typeof value === 'object' && value !== null && keys(value).some((key) => /enforcement/i.test(key));
  const enforced = (value: unknown): boolean => named(ownValue(ownValue(value, 'playabilityStatus'), 'errorScreen')) ||
    named(ownValue(ownValue(value, 'auxiliaryUi'), 'messageRenderers'));
  // Looser than the removal shape: a refusal may carry no videoDetails. Each object counts once, on the first surface to see it.
  const observe = (value: unknown, surface: number): void => {
    if (typeof value !== 'object' || value === null || isArray(value) || observed.has(value)) return;
    const status = ownValue(ownValue(value, 'playabilityStatus'), 'status');
    if (typeof status !== 'string') return;
    observed.add(value);
    const slot = surface * (statuses.length + 1) + statusIndex(status);
    statusCounts[slot] = statusCounts[slot]! + 1;
    if (enforced(value)) enforcementCounts[surface] = enforcementCounts[surface]! + 1;
  };
  // The player's own current data, read only once a warning is on screen.
  const ownPlayer = (): number[] => {
    try {
      const element = document.getElementById('movie_player') as unknown as { getPlayerResponse?: () => unknown } | null;
      const response = element?.getPlayerResponse?.();
      const status = ownValue(ownValue(response, 'playabilityStatus'), 'status');
      if (typeof status === 'string') return [statusIndex(status), enforced(response) ? 1 : 0];
    } catch { /* Reported as unreadable. */ }
    return [-1, 0];
  };
  const player = (value: unknown, surface: number): void => {
    if (onlySurface !== -1'''),
    (PRELOAD,
     r'''  const prune = (value: unknown, surface: number): unknown => {
    if (!enabled) return value;
    try {
      player(value, surface); player(ownValue(value, 'playerResponse'), surface);
      if (isArray(value) && value.length <= 32) {
        for (let i = 0; i < value.length; i++) {
          const item = ownValue(value, String(i));
          player(item, surface); player(ownValue(item, 'playerResponse'), surface);
        }
      }
    } catch { /* Preserve native results for hostile/frozen/reviver-created objects. */ }
    return value;
  };''',
     r'''  const visit = (value: unknown, surface: number, each: (item: unknown, surface: number) => void): void => {
    each(value, surface); each(ownValue(value, 'playerResponse'), surface);
    if (isArray(value) && value.length <= 32) {
      for (let i = 0; i < value.length; i++) {
        const item = ownValue(value, String(i));
        each(item, surface); each(ownValue(item, 'playerResponse'), surface);
      }
    }
  };
  const prune = (value: unknown, surface: number): unknown => {
    if (reporting) try { visit(value, surface, observe); } catch { /* A report must not change native results. */ }
    if (!enabled) return value;
    try { visit(value, surface, player); } catch { /* Preserve native results for hostile/frozen/reviver-created objects. */ }
    return value;
  };'''),
    (PRELOAD,
     r'''          if (enabled) try {
            if (apply(type, receiver, [])''',
     r'''          if (enabled || reporting) try {
            if (apply(type, receiver, [])'''),
    (PRELOAD,
     r'''  return (next: boolean | 'counts'): unknown => {
    if (next === 'counts') return counts;''',
     r'''  return (next: PlayerControl): unknown => {
    if (next === 'counts') return counts;
    if (next === 'playability') return reporting ? [...statusCounts, ...enforcementCounts] : undefined;
    if (next === 'player') return reporting ? ownPlayer() : undefined;'''),
    # Preload: warning check in the isolated world; only a boolean is kept.
    (PRELOAD,
     r'''// Sandboxed preloads cannot require local modules. These literals match the owned,''',
     r'''/** BUG-128 source-only; a unit test keeps this equal to the live check's REFUSAL_TEXT. Only a boolean is kept. */
export const WARNING_TEXT = /ad ?blockers? (?:violate|are not allowed)|allow youtube ads/i;
const WARNING_CONTAINERS = '.ytp-error, yt-playability-error-supported-renderers, #error-screen, ytd-enforcement-message-view-model, tp-yt-paper-dialog, ytd-popup-container, #movie_player';
function warningOnScreen(): boolean {
  try {
    return [...document.querySelectorAll<HTMLElement>(WARNING_CONTAINERS)].slice(0, 20)
      .some((element) => element.getClientRects().length > 0 && WARNING_TEXT.test(element.innerText || ''));
  } catch { return false; }
}

// Sandboxed preloads cannot require local modules. These literals match the owned,'''),
    (PRELOAD,
     r'''args: [enabled, location.origin, typeof variant === 'string' ? variant : 'full'] });''',
     r'''args: [enabled, location.origin, typeof variant === 'string' ? variant : 'full', typeof variant === 'string'] });'''),
    (PRELOAD,
     r'''const control = toggle as (next: boolean | 'counts') => unknown;''',
     r'''const control = toggle as (next: PlayerControl) => unknown;'''),
    (PRELOAD,
     r'''        let reported = typeof variant === 'string' ? JSON.stringify(control('counts')) : '';
''',
     r'''        let reported = typeof variant === 'string' ? JSON.stringify(control('counts')) : '';
        let warningAt = -1, own: unknown = [-1, 0];
        const playability = (): unknown[] | undefined => {
          const data = control('playability');
          return Array.isArray(data) && Array.isArray(own) ? [...(data as unknown[]), warningAt, ...(own as unknown[])] : undefined;
        };
        let reportedPlayability = JSON.stringify(playability());
'''),
    (PRELOAD,
     r'''          if (next !== reported) { reported = next; ipcRenderer.send('horizon:youtube-player-counts', counts); }
''',
     r'''          if (next !== reported) { reported = next; ipcRenderer.send('horizon:youtube-player-counts', counts); }
          if (!warningOnScreen()) { warningAt = -1; own = [-1, 0]; } else if (warningAt === -1) {
            warningAt = Math.round(performance.now() / 1000); own = control('player');
          }
          const report = playability(), text = JSON.stringify(report);
          if (text !== reportedPlayability) { reportedPlayability = text; ipcRenderer.send('horizon:youtube-player-playability', report); }
'''),
    # Policy: the only text that reaches the terminal is built here, from fixed labels.
    (POLICY,
     r'''export function isPlayerOrigin(url: string,''',
     r'''/** Order matches the page hook's list in youtube-preload.ts; anything else is reported as OTHER. */
export const PLAYABILITY_STATUSES = ['OK', 'UNPLAYABLE', 'ERROR', 'LOGIN_REQUIRED', 'CONTENT_CHECK_REQUIRED', 'AGE_CHECK_REQUIRED', 'LIVE_STREAM_OFFLINE'] as const;
const STATUS_LABELS: readonly string[] = [...PLAYABILITY_STATUSES, 'OTHER'];

/**
 * BUG-128 source-only: what player data said, as fixed labels and validated integers. Report layout:
 * status counts per surface, enforcement-key counts per surface, seconds into the page when the
 * warning appeared (-1 none), the player's own status index (-1 not read) and its enforcement flag.
 */
export function formatPlayability(report: unknown, at: Date): string | undefined {
  const per = STATUS_LABELS.length, tail = COUNT_SURFACES.length * per + COUNT_SURFACES.length;
  if (!Array.isArray(report) || report.length !== tail + 3) return undefined;
  const values = report as unknown[];
  if (!values.every((value) => Number.isSafeInteger(value))) return undefined;
  const numbers = values as number[];
  const warning = numbers[tail]!, status = numbers[tail + 1]!, flag = numbers[tail + 2]!;
  if (numbers.slice(0, tail).some((value) => value < 0) || warning < -1 || status < -1 || status >= per || (flag !== 0 && flag !== 1)) return undefined;
  const data = COUNT_SURFACES.map((surface, s) => {
    const seen = STATUS_LABELS.flatMap((label, i) => { const count = numbers[s * per + i]!; return count > 0 ? [`${label}=${String(count)}`] : []; });
    return `${surface}(${seen.length ? seen.join(' ') : 'none'})`;
  });
  const marks = COUNT_SURFACES.map((surface, s) => `${surface}=${String(numbers[COUNT_SURFACES.length * per + s])}`);
  const own = warning === -1 ? 'player=not-read' : status === -1 ? 'player=unreadable' : `player=${STATUS_LABELS[status]!} player-enforcement=${flag === 1 ? 'yes' : 'no'}`;
  const clock = [at.getHours(), at.getMinutes(), at.getSeconds()].map((part) => String(part).padStart(2, '0')).join(':');
  return `[BUG-128 diagnostic] at=${clock} data: ${data.join(' ')} enforcement: ${marks.join(' ')} warning=${warning === -1 ? 'none' : `${String(warning)}s`} ${own}`;
}

export function isPlayerOrigin(url: string,'''),
    (COSMETICS,
     r'''import { formatPruningCounts, isPlayerOrigin,''',
     r'''import { formatPlayability, formatPruningCounts, isPlayerOrigin,'''),
    (COSMETICS,
     r'''  ipcMain.on('horizon:youtube-player-policy', (event: IpcMainEvent) => {''',
     r'''  if (diagnosticVariant) ipcMain.on('horizon:youtube-player-playability', (event: IpcMainEvent, report: unknown) => {
    try {
      if (diagnosticVariant() === undefined || ownedPlayerUrl(event) === undefined) return;
      const line = formatPlayability(report, new Date());
      if (line !== undefined) console.log(line);
    } catch { /* A frame can disappear during validation. */ }
  });
  ipcMain.on('horizon:youtube-player-policy', (event: IpcMainEvent) => {'''),
    # Unit coverage.
    (UNIT,
     r'''import { installPlayerPruning } from '../../src/main/shield/youtube-preload';
import { diagnosticPruningVariant, formatPruningCounts, PRUNING_VARIANTS, type PruningVariant } from '../../src/main/shield/youtube-policy';
''',
     r'''import { installPlayerPruning, WARNING_TEXT } from '../../src/main/shield/youtube-preload';
import { diagnosticPruningVariant, formatPlayability, formatPruningCounts, PLAYABILITY_STATUSES, PRUNING_VARIANTS, type PruningVariant } from '../../src/main/shield/youtube-policy';
import { REFUSAL_TEXT } from '../youtube/canary-verdict';
'''),
    (UNIT,
     r'''test('the count line holds fixed labels and integers; anything else is refused', () => {''',
     r'''/** A page with the source-only report on or off; `own` is what the fixture player answers. */
function reportingPage(reporting: boolean, enabled = true, variant = 'full', own = 'undefined'): vm.Context {
  const context = vm.createContext({ URL });
  vm.runInContext(`window = globalThis; window.top = window; location = {origin:'https://www.youtube.com'};
    class Response { constructor(url, value) { this._url=url; this._value=value; } get url() {return this._url;} json() { return Promise.resolve(this._value); } }
    let playerCalls = 0;
    document = {getElementById: () => ({getPlayerResponse: () => { playerCalls++; return ${own}; }})};
    const toggle = (${installPlayerPruning.toString()})(${String(enabled)},location.origin,${JSON.stringify(variant)},${String(reporting)});
    function player() {return {videoDetails:{videoId:'fixture0001'},playabilityStatus:{status:'OK'},adPlacements:[1],playerAds:[2],adSlots:[3]};}`, context);
  return context;
}
const report = (context: vm.Context): number[] => JSON.parse(vm.runInContext("JSON.stringify(toggle('playability'))", context) as string) as number[];
const REFUSED = "{playabilityStatus:{status:'ERROR',reason:'SECRET-REASON',errorScreen:{playerEnforcementRenderer:{}}}}";

test('without the report nothing is observed and the player is never read', () => {
  const context = reportingPage(false, true, 'full', REFUSED);
  vm.runInContext('JSON.parse(JSON.stringify(player()))', context);
  assert.equal(vm.runInContext("[typeof toggle('playability'), typeof toggle('player'), playerCalls].join()", context), 'undefined,undefined,0');
});

test('the report counts each object once, before removal, on every arm and with removal off', async () => {
  for (const variant of PRUNING_VARIANTS) {
    for (const enabled of [true, false]) {
      const context = reportingPage(true, enabled, variant);
      vm.runInContext('window.ytInitialPlayerResponse=player(); window.ytInitialPlayerResponse; JSON.parse(JSON.stringify(player()))', context);
      await (vm.runInContext(`new Response(${RESPONSE}, player()).json()`, context) as Promise<unknown>);
      const counts = report(context), label = `${variant} ${String(enabled)}`;
      assert.deepEqual([counts[0], counts[8], counts[16]], [1, 1, 1], label);
      assert.equal(counts.reduce((sum, value) => sum + value, 0), 3, label);
      assert.equal(vm.runInContext('Object.hasOwn(JSON.parse(JSON.stringify(player())),"adSlots")', context), !enabled || ['field-placements', 'field-player-ads', 'surface-initial', 'surface-response'].includes(variant), label);
    }
  }
});

test('a refusal with no videoDetails is seen, its enforcement key counted and its text not kept', () => {
  const context = reportingPage(true, true, 'field-ad-slots', REFUSED);
  vm.runInContext(`JSON.parse(JSON.stringify(${REFUSED}))`, context);
  const counts = report(context);
  assert.equal(counts[8 + 2], 1, 'parse ERROR');
  assert.equal(counts[24 + 1], 1, 'parse enforcement');
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(toggle('player'))", context) as string), [2, 1]);
  assert.equal(vm.runInContext('playerCalls', context), 1);
  assert.doesNotMatch(JSON.stringify(counts), /SECRET/);
});

test('accessors are not invoked and an unreadable player reports as such', () => {
  const context = reportingPage(true, true, 'full', "{get playabilityStatus() { throw new Error('page'); }}");
  vm.runInContext("JSON.parse('{\"playabilityStatus\":{\"status\":\"OK\"}}'); window.touched = 0; const hostile = {get playabilityStatus() { window.touched++; return {status:'OK'}; }}; window.ytInitialPlayerResponse = hostile;", context);
  assert.equal(vm.runInContext('window.touched', context), 0);
  assert.equal(report(context)[8], 1);
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(toggle('player'))", context) as string), [-1, 0]);
});

test('the hook and policy agree on status order, and the warning wording matches the canary', () => {
  PLAYABILITY_STATUSES.forEach((status, index) => {
    const context = reportingPage(true, true, 'full', `{playabilityStatus:{status:${JSON.stringify(status)}}}`);
    assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(toggle('player'))", context) as string), [index, 0], status);
  });
  const other = reportingPage(true, true, 'full', "{playabilityStatus:{status:'SOMETHING_NEW'}}");
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(toggle('player'))", other) as string), [PLAYABILITY_STATUSES.length, 0]);
  assert.equal(WARNING_TEXT.source, REFUSAL_TEXT.source);
  assert.match("Ad blockers violate YouTube's Terms of Service", WARNING_TEXT);
});

test('the playability line holds fixed labels and integers; anything else is refused', () => {
  const at = new Date(2026, 10, 3, 7, 5, 9), counts = new Array<number>(27).fill(0);
  assert.equal(formatPlayability([...counts, -1, -1, 0], at),
    '[BUG-128 diagnostic] at=07:05:09 data: initial(none) parse(none) response(none) enforcement: initial=0 parse=0 response=0 warning=none player=not-read');
  const seen = [...counts]; seen[0] = 1; seen[8] = 2; seen[10] = 1; seen[15] = 4; seen[25] = 1;
  assert.equal(formatPlayability([...seen, 7, 2, 1], at),
    '[BUG-128 diagnostic] at=07:05:09 data: initial(OK=1) parse(OK=2 ERROR=1 OTHER=4) response(none) enforcement: initial=0 parse=1 response=0 warning=7s player=ERROR player-enforcement=yes');
  assert.match(formatPlayability([...counts, 3, -1, 0], at) ?? '', /warning=3s player=unreadable$/);
  for (const bad of [undefined, null, 'x', {}, [], [...counts, -1, -1], [...counts, -1, -1, 0, 0], ['https://www.youtube.com/watch?v=secret', ...counts.slice(1), -1, -1, 0],
    [-1, ...counts.slice(1), -1, -1, 0], [...counts, -2, -1, 0], [...counts, 1, 8, 0], [...counts, 1, -2, 0], [...counts, 1, 0, 2], [1.5, ...counts.slice(1), -1, -1, 0]]) {
    assert.equal(formatPlayability(bad, at), undefined, JSON.stringify(bad));
  }
});

test('the count line holds fixed labels and integers; anything else is refused', () => {'''),
    # Native coverage through the real preload and IPC gates.
    (NATIVE,
     r'''removed: initial\((\w+=\d+ ?){3}\) parse\((\w+=\d+ ?){3}\) response\((\w+=\d+ ?){3}\))$/, line);''',
     r'''removed: initial\((\w+=\d+ ?){3}\) parse\((\w+=\d+ ?){3}\) response\((\w+=\d+ ?){3}\)|at=\d\d:\d\d:\d\d data: initial\([\w= ]+\) parse\([\w= ]+\) response\([\w= ]+\) enforcement: initial=\d+ parse=\d+ response=\d+ warning=(none|\d+s) player=[\w-]+( player-enforcement=(yes|no))?)$/, line);'''),
    (NATIVE,
     r'''    // A source run with no arm selected: no reply, no reporting, full behavior.
''',
     r'''    // BUG-128 source-only report: a refusal in parsed data, then a warning on screen, then the warning clearing.
    arm = 'full'; lines.length = 0;
    const refused = await load(shell, 'variant-refusal');
    await wait(() => lines.some((line) => /data: initial\(OK=1\) .* warning=none player=not-read$/.test(line)));
    await js(refused.contents, `(() => { const data = '{"videoDetails":{"videoId":"fixture0001"},"playabilityStatus":{"status":"ERROR","reason":"SECRET-REASON","errorScreen":{"playerEnforcementRenderer":{}}}}';
      JSON.parse(data);
      const player = document.createElement('div'); player.id = 'movie_player'; player.textContent = "Ad blockers violate YouTube's Terms of Service";
      player.getPlayerResponse = () => JSON.parse(data); document.body.append(player); return true; })()`);
    await wait(() => lines.some((line) => /data: initial\(OK=1\) parse\(.*ERROR=\d.*\) .*enforcement: initial=0 parse=[1-9]\d* response=0 warning=\d+s player=ERROR player-enforcement=yes$/.test(line)));
    await js(refused.contents, "document.getElementById('movie_player').remove(); true");
    await wait(() => / warning=none player=not-read$/.test(lines[lines.length - 1] ?? ''));
    for (const line of lines) assert.doesNotMatch(line, /SECRET|fixture0001|Terms of Service|variant-refusal/, line);
    pass('the source-only report shows player data, the warning and the player state as fixed labels, with no page text');

    // A source run with no arm selected: no reply, no reporting, full behavior.
'''),
    ('scripts/test-youtube-regression.mjs',
     r'''Variant fixture summary: 6 PASS''',
     r'''Variant fixture summary: 7 PASS'''),
    (PLAYER,
     r'''    assert.equal(ipcMain.listenerCount('horizon:youtube-player-counts'), 0, 'production wiring accepts no diagnostic counts');
''',
     r'''    assert.equal(ipcMain.listenerCount('horizon:youtube-player-counts'), 0, 'production wiring accepts no diagnostic counts');
    assert.equal(ipcMain.listenerCount('horizon:youtube-player-playability'), 0, 'production wiring accepts no diagnostic report');
'''),
])
