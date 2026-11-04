import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';

// Execute the actual CLI branch without opening Electron or contacting a website.
const source = fs.readFileSync(path.resolve(__dirname, '../../../tools/blank-window-real.mjs'), 'utf8');
const begin = source.indexOf('  if (CYCLES > 0) {');
const end = source.indexOf("  shell.window.on('focus'", begin);
assert.ok(begin > 0 && end > begin);

async function run(options: { wrong?: boolean; hidden?: boolean; zero?: boolean; closeAt?: number; dark?: boolean; captureError?: boolean } = {}) {
  let destroyed = options.closeAt === 0;
  let waits = 0;
  let exitCode: number | undefined;
  let cleaned = false;
  const records: Record<string, unknown>[] = [];
  const context = vm.createContext({
    CYCLES: 2, AWAY_MS: 0, watcher: 0,
    shell: { window: { isDestroyed: () => destroyed, minimize() {}, restore() {}, focus() {} } },
    delay: () => { if (++waits === options.closeAt) destroyed = true; },
    layoutState: () => ({ ui: [0, 0, options.zero ? 0 : 800, 600], tab: [0, 132, 800, 468], wrong: options.wrong ?? false }),
    pageState: () => ({ uiPage: options.hidden ? 'hidden 800x600' : 'visible 800x600', tabPage: 'visible 800x468' }),
    pixels: () => { if (options.captureError) throw new Error('capture unavailable'); return { verdict: options.dark ? 'PAGE-DARK' : 'ok' }; },
    clearInterval: () => { cleaned = true; },
    log: (event: string, data: Record<string, unknown>) => records.push({ event, ...data }),
    app: { exit: (code: number) => { exitCode = code; } },
  });
  await vm.runInContext(`(async () => { ${source.slice(begin, end)} })()`, context);
  assert.equal(cleaned, true);
  const summary = records.find(record => record.event === 'summary');
  assert.ok(summary);
  return { exitCode, summary };
}

test('BUG-134: completed healthy cycles pass; dark content alone is diagnostic', async () => {
  for (const dark of [false, true]) {
    const { exitCode, summary } = await run({ dark });
    assert.equal(exitCode, 0);
    assert.equal(summary.completedCycles, 2);
    assert.equal(summary.passed, true);
  }
});

test('BUG-134: wrong restored bounds, hidden pages and zero minimized widths fail', async () => {
  for (const options of [{ wrong: true }, { hidden: true }, { zero: true }]) {
    const { exitCode, summary } = await run(options);
    assert.equal(exitCode, 1);
    assert.equal(summary.completedCycles, 2);
    assert.equal(summary.passed, false);
  }
});

test('BUG-134: closing before or during requested cycles fails with actual completion count', async () => {
  for (const [closeAt, completed] of [[0, 0], [1, 0], [2, 0], [3, 1], [4, 1]]) {
    const { exitCode, summary } = await run({ closeAt });
    assert.equal(exitCode, 1, `close at wait ${closeAt}`);
    assert.equal(summary.completedCycles, completed);
    assert.equal(summary.cycles, 2, 'requested count retained for historical log readers');
  }
});

test('BUG-134: unavailable pixel capture is reported separately and fails verification', async () => {
  const { exitCode, summary } = await run({ captureError: true });
  assert.equal(exitCode, 1);
  assert.equal(summary.captureErrors, 2);
});
