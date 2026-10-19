import type { ContextMenuParams } from 'electron';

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
