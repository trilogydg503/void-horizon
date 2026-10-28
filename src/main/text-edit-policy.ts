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
