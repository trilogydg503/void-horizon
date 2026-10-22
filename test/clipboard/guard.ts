/**
 * Owner-approved (2026-10-19) real Windows clipboard access for the clipboard suite only.
 * Back up first, refuse anything that cannot be restored faithfully, restore and verify.
 * Electron 44's clipboard API is asynchronous; every call is awaited with a deadline.
 * Contents are never logged or written to disk: only MIME types and sizes.
 * Images come back re-encoded by Chromium (different PNG bytes, identical pixels).
 */
import { clipboard, ClipboardItem, nativeImage, type ClipboardBookmark } from 'electron';

import { clipboardPlan, RAW_FORMAT as RAW } from './plan';

type Value = Blob | ClipboardBookmark;
export interface ClipboardBackup { entries: [string, Value][]; summary: string[] }
/** The clipboard holds content that cannot be restored faithfully; nothing was written. */
export class ClipboardRefused extends Error {}

export async function within<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([promise, new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms); })]);
  } finally { clearTimeout(timer); }
}

const describe = (type: string, value: Value): string => `${type} (${value instanceof Blob ? `${value.size} bytes` : 'bookmark'})`;

/** Throws before any write when the current clipboard cannot be restored exactly enough. */
export async function backupClipboard(): Promise<ClipboardBackup> {
  const items = await within(clipboard.read(), 5000, 'clipboard backup read');
  const plan = clipboardPlan(items.map((item) => item.types));
  if (plan.refuse) throw new ClipboardRefused(`Clipboard holds ${plan.refuse} that cannot be restored faithfully; nothing was written. Copy some plain text or an image first, then rerun`);
  const entries: [string, Value][] = [];
  for (const type of plan.keep) entries.push([type, await within<Value>(items[0]!.getType(type), 10000, `clipboard backup ${type}`)]);
  return { entries, summary: entries.map(([type, value]) => describe(type, value)) };
}

/** Chromium prefixes HTML it reads with a charset meta; compare the payload only. */
async function text(value: Value): Promise<string | undefined> {
  return value instanceof Blob ? (await value.text()).replace(/^<meta charset=['"]?utf-8['"]?>/i, '') : undefined;
}

/** Chromium re-encodes clipboard images, so compare decoded size and bitmap, not bytes. */
async function samePixels(before: Value, after: Value): Promise<boolean> {
  if (!(before instanceof Blob) || !(after instanceof Blob)) return false;
  const decode = async (blob: Blob): Promise<Electron.NativeImage> => nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()));
  const [a, b] = [await decode(before), await decode(after)];
  if (a.isEmpty() || b.isEmpty()) return false;
  const [sa, sb] = [a.getSize(), b.getSize()];
  return sa.width === sb.width && sa.height === sb.height && a.toBitmap().equals(b.toBitmap());
}

/** Restores the backup, then verifies every type is present and text types match exactly. */
export async function restoreClipboard(backup: ClipboardBackup): Promise<string[]> {
  if (backup.entries.length === 0) clipboard.clear();
  else await within(clipboard.write([new ClipboardItem(Object.fromEntries(backup.entries))]), 10000, 'clipboard restore');
  const items = await within(clipboard.read(), 5000, 'clipboard restore verification');
  const now = new Map<string, Value>();
  for (const item of items) for (const type of item.types)
    if (!type.startsWith(RAW)) now.set(type, await within<Value>(item.getType(type), 10000, `verify ${type}`));
  if (backup.entries.length === 0 && now.size > 0) throw new Error('Clipboard was empty but restore left content');
  for (const [type, value] of backup.entries) {
    const restored = now.get(type);
    if (restored === undefined) throw new Error(`Restored clipboard lacks ${type}`);
    if (type.startsWith('text/') && await text(restored) !== await text(value)) throw new Error(`Restored ${type} differs from the backup`);
    if (type.startsWith('image/') && !await samePixels(value, restored)) throw new Error(`Restored ${type} pixels differ from the backup`);
  }
  return backup.summary;
}
