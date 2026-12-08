import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { bestArea, cascadePlacement, defaultBounds, fitInside, parsePlacement, resolvePlacement, WINDOW_FILE, WindowPlacementStore, type Rect } from '../../src/main/window-placement';

// The owner's display (BUG-146): 2880x1800 at 200 % = 1440x900, taskbar 48.
const OWNER: Rect = { x: 0, y: 0, width: 1440, height: 852 };
const RIGHT: Rect = { x: 1440, y: 0, width: 1920, height: 1032 };
// The page area YouTube's Shorts player needs before it is cut off (measured 2026-12-07).
const SHORTS_MIN_PAGE = 632; const HEADER = 132; const FRAME = 36;

test('BUG-146: the first window is centred, 1280 wide and as tall as the work area, leaving Shorts room', () => {
  const bounds = defaultBounds(OWNER);
  assert.deepEqual(bounds, { x: 80, y: 0, width: 1280, height: 852 });
  // 852 - 35 - 132 = 685 px of page; the old fixed 800 px window gave 633 (measured), one pixel of margin.
  assert.ok(bounds.height - FRAME - HEADER >= SHORTS_MIN_PAGE + 40);
  assert.deepEqual(defaultBounds({ x: 0, y: 0, width: 3840, height: 2112 }), { x: 1280, y: 516, width: 1280, height: 1080 });
  assert.deepEqual(defaultBounds({ x: -1024, y: 0, width: 1024, height: 720 }), { x: -1024, y: 0, width: 1024, height: 720 });
});

test('BUG-146: saved bounds are fitted fully inside the display they overlap most', () => {
  // Bottom hanging off the screen: moved up, never cut.
  assert.deepEqual(fitInside({ x: 80, y: 230, width: 1280, height: 800 }, OWNER), { x: 80, y: 52, width: 1280, height: 800 });
  // Larger than the work area: shrunk to it.
  assert.deepEqual(fitInside({ x: -40, y: -40, width: 2000, height: 1200 }, OWNER), OWNER);
  // Below the window minimum: grown to it.
  assert.deepEqual(fitInside({ x: 10, y: 10, width: 100, height: 50 }, OWNER), { x: 10, y: 10, width: 640, height: 400 });
  // Mostly on the right monitor: stays there.
  assert.equal(bestArea({ x: 1300, y: 100, width: 1000, height: 700 }, [OWNER, RIGHT]), RIGHT);
  assert.equal(bestArea({ x: 5000, y: 5000, width: 800, height: 600 }, [OWNER, RIGHT]), undefined);
});

test('BUG-146: resolve uses the saved placement, or the default when no display shows it', () => {
  const saved = { bounds: { x: 100, y: 60, width: 900, height: 600 }, maximized: true };
  assert.deepEqual(resolvePlacement(saved, [OWNER], OWNER), saved);
  assert.deepEqual(resolvePlacement(undefined, [OWNER], OWNER), { bounds: defaultBounds(OWNER), maximized: false });
  // A monitor that is gone: default on the primary display, not maximized.
  assert.deepEqual(resolvePlacement({ bounds: { x: 1600, y: 50, width: 900, height: 600 }, maximized: true }, [OWNER], OWNER), { bounds: defaultBounds(OWNER), maximized: false });
});

test('BUG-146: private windows cascade beside the source and wrap at the work area edge', () => {
  assert.deepEqual(cascadePlacement({ bounds: { x: 100, y: 60, width: 900, height: 600 }, maximized: false }, [OWNER], OWNER),
    { bounds: { x: 124, y: 84, width: 900, height: 600 }, maximized: false });
  assert.deepEqual(cascadePlacement({ bounds: defaultBounds(OWNER), maximized: true }, [OWNER], OWNER),
    { bounds: { x: 0, y: 0, width: 1280, height: 852 }, maximized: true });
});

test('BUG-146: window.json accepts only the exact shape with integer geometry', () => {
  const good = { schema: 1, bounds: { x: -8, y: 0, width: 900, height: 600 }, maximized: false };
  assert.deepEqual(parsePlacement(good), { bounds: good.bounds, maximized: false });
  for (const bad of [
    { ...good, extra: 1 }, { schema: 1, bounds: good.bounds }, { ...good, maximized: 'yes' }, { ...good, bounds: [1, 2, 3, 4] },
    { ...good, bounds: { ...good.bounds, width: 0 } }, { ...good, bounds: { ...good.bounds, x: 1.5 } }, { ...good, bounds: { ...good.bounds, y: 1e9 } },
    { ...good, bounds: { ...good.bounds, z: 1 } },
  ]) assert.equal(parsePlacement(bad as Record<string, unknown>), undefined, JSON.stringify(bad));
});

test('BUG-146: the store writes on change only, ignores damage and leaves a newer file alone', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-placement-'));
  try {
    const file = path.join(directory, WINDOW_FILE);
    const store = WindowPlacementStore.open(directory);
    assert.equal(store.saved, undefined);
    const placement = { bounds: { x: 100, y: 60, width: 900.4, height: 600 }, maximized: true };
    assert.equal(store.remember(placement), true);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { schema: 1, bounds: { x: 100, y: 60, width: 900, height: 600 }, maximized: true });
    const written = fs.statSync(file).mtimeMs; fs.utimesSync(file, new Date(0), new Date(0));
    assert.equal(store.remember(placement), true);
    assert.equal(fs.statSync(file).mtimeMs, 0, 'an unchanged placement is not rewritten'); assert.ok(written > 0);
    assert.deepEqual(WindowPlacementStore.open(directory).saved, { bounds: { x: 100, y: 60, width: 900, height: 600 }, maximized: true });

    fs.writeFileSync(file, 'not json');
    const damaged = WindowPlacementStore.open(directory);
    assert.equal(damaged.saved, undefined);
    assert.equal(damaged.remember({ bounds: { x: 1, y: 2, width: 700, height: 500 }, maximized: false }), true);
    assert.equal(fs.readdirSync(directory).filter((name) => name !== WINDOW_FILE).length, 0, 'geometry is never set aside');

    const newer = JSON.stringify({ schema: 2, bounds: { x: 0, y: 0, width: 800, height: 600 }, maximized: false, extra: true });
    fs.writeFileSync(file, newer);
    const future = WindowPlacementStore.open(directory);
    assert.equal(future.saved, undefined);
    assert.equal(future.remember({ bounds: { x: 1, y: 2, width: 700, height: 500 }, maximized: false }), false);
    assert.equal(fs.readFileSync(file, 'utf8'), newer);

    fs.rmSync(file); fs.mkdirSync(file);
    const blocked = WindowPlacementStore.open(directory);
    assert.equal(blocked.remember({ bounds: { x: 1, y: 2, width: 700, height: 500 }, maximized: false }), false);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
