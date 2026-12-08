/**
 * Where browser windows open (BUG-146).
 *
 * Before this, every window opened at a fixed 1280×800 and nothing remembered a resize, a move or
 * Maximize. With the 132 px header that left YouTube 633 px of page on a 1440×900 (200 %) screen, and
 * the Shorts player needs at least 632 px before YouTube stops shrinking it and cuts it off.
 *
 * - The first window ever opens centred, as wide as before (1280, or the work area if narrower) and as
 *   tall as the work area (at most 1080), like Chrome's first-run window.
 * - The normal window's last restored bounds and its maximized state are saved when it closes
 *   (`<userData>/window.json`, schema 1) and used for the next normal window.
 * - Saved bounds are fitted fully inside the work area of the display they overlap most; bounds that
 *   overlap no display fall back to the default on the primary display. A window therefore never opens
 *   with its bottom or its caption buttons off screen.
 * - Private windows never save anything here. They open beside the normal window (24 px down and right)
 *   and copy its maximized state.
 * - Geometry is not browsing data: an unreadable file is ignored and replaced at the next close, never
 *   set aside. A file from a newer version is left untouched.
 *
 * Pure geometry and the small store only; `browser-windows.ts` reads the displays from Electron.
 */
import path from 'node:path';
import { readVersionedJson, writeJsonAtomic } from './json-file';

export interface Rect { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
export interface Placement { readonly bounds: Rect; readonly maximized: boolean }

export const WINDOW_FILE = 'window.json';
export const WINDOW_SCHEMA = 1;
export const DEFAULT_WIDTH = 1280;
export const DEFAULT_MAX_HEIGHT = 1080;
export const MIN_WIDTH = 640;
export const MIN_HEIGHT = 400;
export const CASCADE = 24;
const MAX_BYTES = 4096;
const LIMIT = 100_000;

const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);

function overlap(a: Rect, b: Rect): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/** The first-run window: centred, 1280 wide and as tall as the work area (at most 1080). */
export function defaultBounds(area: Rect): Rect {
  const width = Math.min(DEFAULT_WIDTH, area.width);
  const height = Math.min(DEFAULT_MAX_HEIGHT, area.height);
  return { x: area.x + Math.floor((area.width - width) / 2), y: area.y + Math.floor((area.height - height) / 2), width, height };
}

/** `bounds` resized to fit `area` (never below the window minimum unless the area itself is smaller) and moved fully inside it. */
export function fitInside(bounds: Rect, area: Rect): Rect {
  const width = clamp(Math.round(bounds.width), Math.min(MIN_WIDTH, area.width), area.width);
  const height = clamp(Math.round(bounds.height), Math.min(MIN_HEIGHT, area.height), area.height);
  return {
    x: clamp(Math.round(bounds.x), area.x, area.x + area.width - width),
    y: clamp(Math.round(bounds.y), area.y, area.y + area.height - height),
    width, height,
  };
}

/** The work area `bounds` overlaps most, or undefined when it overlaps none. */
export function bestArea(bounds: Rect, areas: readonly Rect[]): Rect | undefined {
  let best: Rect | undefined; let most = 0;
  for (const area of areas) { const shared = overlap(bounds, area); if (shared > most) { most = shared; best = area; } }
  return best;
}

/** Where the normal window opens: the saved placement fitted to a current display, else the default. */
export function resolvePlacement(saved: Placement | undefined, areas: readonly Rect[], primary: Rect): Placement {
  const area = saved && bestArea(saved.bounds, areas);
  if (!saved || !area) return { bounds: defaultBounds(primary), maximized: false };
  return { bounds: fitInside(saved.bounds, area), maximized: saved.maximized };
}

/** A further window beside `source`: offset down and right, wrapping to the work area's corner when it would leave it. */
export function cascadePlacement(source: Placement, areas: readonly Rect[], primary: Rect): Placement {
  const area = bestArea(source.bounds, areas) ?? primary;
  const fitted = fitInside(source.bounds, area);
  let x = fitted.x + CASCADE; let y = fitted.y + CASCADE;
  if (x + fitted.width > area.x + area.width || y + fitted.height > area.y + area.height) { x = area.x; y = area.y; }
  return { bounds: { x, y, width: fitted.width, height: fitted.height }, maximized: source.maximized };
}

function isCoordinate(value: unknown): value is number { return typeof value === 'number' && Number.isSafeInteger(value) && Math.abs(value) <= LIMIT; }
function isLength(value: unknown): value is number { return isCoordinate(value) && value > 0; }

/** Exact shape only: `{ schema, bounds: { x, y, width, height }, maximized }` with integer geometry. */
export function parsePlacement(record: Record<string, unknown>): Placement | undefined {
  if (Object.keys(record).sort().join(',') !== 'bounds,maximized,schema') return undefined;
  const bounds = record['bounds']; const maximized = record['maximized'];
  if (typeof maximized !== 'boolean' || typeof bounds !== 'object' || bounds === null || Array.isArray(bounds)) return undefined;
  const rect = bounds as Record<string, unknown>;
  if (Object.keys(rect).sort().join(',') !== 'height,width,x,y') return undefined;
  const { x, y, width, height } = rect;
  if (!isCoordinate(x) || !isCoordinate(y) || !isLength(width) || !isLength(height)) return undefined;
  return { bounds: { x, y, width, height }, maximized };
}

function same(a: Placement | undefined, b: Placement): boolean {
  return a !== undefined && a.maximized === b.maximized && a.bounds.x === b.bounds.x && a.bounds.y === b.bounds.y
    && a.bounds.width === b.bounds.width && a.bounds.height === b.bounds.height;
}

/** The normal window's remembered placement. Writes happen only when a normal window closes with a changed placement. */
export class WindowPlacementStore {
  private current: Placement | undefined;
  private constructor(readonly file: string, private readonly writable: boolean) {
    const read = readVersionedJson(file, MAX_BYTES, WINDOW_SCHEMA);
    this.writable = writable && read.kind !== 'newer';
    this.current = read.kind === 'ok' ? parsePlacement(read.record) : undefined;
  }

  static open(directory: string): WindowPlacementStore { return new WindowPlacementStore(path.join(directory, WINDOW_FILE), true); }

  get saved(): Placement | undefined { return this.current; }

  /** Best effort: a failed write keeps the previous file and is retried at the next close. */
  remember(placement: Placement): boolean {
    const bounds = placement.bounds;
    const clean: Placement = { bounds: { x: Math.round(bounds.x), y: Math.round(bounds.y), width: Math.round(bounds.width), height: Math.round(bounds.height) }, maximized: placement.maximized };
    if (!this.writable || !isCoordinate(clean.bounds.x) || !isCoordinate(clean.bounds.y) || !isLength(clean.bounds.width) || !isLength(clean.bounds.height)) return false;
    if (same(this.current, clean)) return true;
    try { writeJsonAtomic(this.file, { schema: WINDOW_SCHEMA, bounds: clean.bounds, maximized: clean.maximized }, undefined, MAX_BYTES); }
    catch { return false; }
    this.current = clean; return true;
  }
}
