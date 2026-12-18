import type { ContextMenuParams } from 'electron';
import { downloadKind } from './download-path';
import { isWebUrl } from './navigation-policy';

export type EditAction = 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'pasteAndMatchStyle' | 'selectAll';
export interface EditItem { action: EditAction; label: string; enabled: boolean; separator?: boolean }
// No shortcut table: Chromium maps the Windows editing keys after page keydown (BUG-092).

/** Labels are static; selection/title/URL never become menu labels or commands. */
export function editItems(params: Pick<ContextMenuParams, 'isEditable' | 'editFlags'>): EditItem[] {
  const flags = params.editFlags;
  const items: EditItem[] = [];
  if (params.isEditable) items.push(
    { action: 'undo', label: 'Undo', enabled: flags.canUndo },
    { action: 'redo', label: 'Redo', enabled: flags.canRedo },
    { action: 'cut', label: 'Cut', enabled: flags.canCut, separator: true });
  items.push({ action: 'copy', label: 'Copy', enabled: flags.canCopy });
  if (params.isEditable) items.push(
    { action: 'paste', label: 'Paste', enabled: flags.canPaste },
    { action: 'pasteAndMatchStyle', label: 'Paste as plain text', enabled: flags.canPaste });
  items.push({ action: 'selectAll', label: 'Select all', enabled: flags.canSelectAll, separator: true });
  return items;
}

/**
 * Address bar Paste and go text, cleaned as Chromium's omnibox cleans a paste: whitespace runs that hold a
 * line break are removed (a link wrapped across lines joins up), other runs become one space, and the ends
 * are trimmed. Other control characters stay, so the address parser refuses them as it does typed input.
 */
export function addressPasteText(raw: string): string {
  return raw.replace(/\s*[\r\n\u2028\u2029]\s*/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * Print selection's ceiling in UTF-16 units: roughly 150 printed pages. Chromium hands over the whole
 * selection (293,409 characters measured on Electron 45.6.0), so the cap is ours. Worst case, every
 * character is `&` (5 bytes escaped) and the base64 print page still fits Chromium's 2 MiB URL limit.
 */
export const SELECTION_PRINT_LIMIT = 256 * 1024;
export interface PrintItem { label: string; enabled: boolean }

/**
 * Print selection (owner request 2026-12-05): highlighted text on a website page, outside editable fields,
 * as in Chrome. The text never becomes a label. Trusted UI and viewer pages get none (viewers have Print).
 */
export function printSelectionItem(params: Pick<ContextMenuParams, 'isEditable' | 'selectionText'>, page: string): PrintItem | undefined {
  if (params.isEditable || !params.selectionText.trim() || !isWebUrl(page)) return undefined;
  const fits = params.selectionText.length <= SELECTION_PRINT_LIMIT;
  return { label: fits ? 'Print selection' : 'Print selection (too long)', enabled: fits };
}

export type ImageAction = 'downloadImage' | 'copyImage';
export interface ImageItem { action: ImageAction; label: string; enabled: boolean }

/**
 * Image entries for an image on a website page. Download takes the profile's normal download
 * path; the image URL never becomes a label. Trusted UI and viewer pages get none.
 */
export function imageItems(params: Pick<ContextMenuParams, 'mediaType' | 'srcURL' | 'hasImageContents'>, page: string): ImageItem[] {
  if (params.mediaType !== 'image' || !isWebUrl(page)) return [];
  const kind = downloadKind(params.srcURL);
  return [
    // Same source limits as the download manager: web URLs up to 8 KiB, or files made by the page.
    { action: 'downloadImage', label: 'Download image', enabled: kind === 'page' || kind === 'web' && params.srcURL.length <= 8192 },
    { action: 'copyImage', label: 'Copy image', enabled: params.hasImageContents },
  ];
}

export type LinkAction = 'openLinkTab' | 'openLinkPrivate' | 'saveLink' | 'copyLink';
/** `more` entries sit in the "More link options" submenu (owner request 2026-11-14, as in Brave). */
export interface LinkItem { action: LinkAction; label: string; enabled: boolean; more?: true }
/** Chromium's URL length limit: longer link addresses are neither opened nor copied. */
export const LINK_URL_LIMIT = 2 * 1024 * 1024;

/** A link the address bar would also open: http(s), no .onion/.i2p host, no embedded credentials. */
export function isOpenableLink(raw: string): boolean {
  if (raw.length > LINK_URL_LIMIT || !isWebUrl(raw)) return false;
  try { const url = new URL(raw); return !url.username && !url.password; } catch { return false; }
}

/** The download manager's limit for web addresses (as for Download image); longer links cannot be saved. */
export const SAVE_LINK_URL_LIMIT = 8192;

/**
 * A link Save link as can fetch: an openable web link up to 8 KiB, or a file the page made (data:/blob:),
 * the same sources the download manager accepts.
 */
export function isSaveableLink(raw: string): boolean {
  if (raw.length > LINK_URL_LIMIT) return false;
  const kind = downloadKind(raw);
  return kind === 'page' || kind === 'web' && raw.length <= SAVE_LINK_URL_LIMIT && isOpenableLink(raw);
}

/**
 * Link entries for a link on a website page. The address never becomes a label; trusted UI and
 * viewer pages get none. A private window opens links only in its own private tabs.
 * Save link as (owner request 2026-12-17, as in Brave) sits in the submenu before Copy link address.
 */
export function linkItems(params: Pick<ContextMenuParams, 'linkURL'>, page: string,
  options: { privateWindow: boolean; privateAvailable: boolean; saveAvailable: boolean }): LinkItem[] {
  const link = params.linkURL;
  if (!link || !isWebUrl(page)) return [];
  const open = isOpenableLink(link);
  const items: LinkItem[] = [{ action: 'openLinkTab', label: 'Open link in new tab', enabled: open }];
  if (!options.privateWindow && options.privateAvailable)
    items.push({ action: 'openLinkPrivate', label: 'Open link in private window', enabled: open, more: true });
  if (options.saveAvailable) items.push({ action: 'saveLink', label: 'Save link as...', enabled: isSaveableLink(link), more: true });
  items.push({ action: 'copyLink', label: 'Copy link address', enabled: link.length <= LINK_URL_LIMIT, more: true });
  return items;
}
