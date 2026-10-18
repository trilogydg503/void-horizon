import type { ContextMenuParams, Input } from 'electron';

export type EditAction = 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'pasteAndMatchStyle' | 'selectAll';
export interface EditItem { action: EditAction; label: string; enabled: boolean; separator?: boolean }
const CONTROL_ACTIONS = new Map<string, EditAction>([
  ['c', 'copy'], ['x', 'cut'], ['v', 'paste'], ['a', 'selectAll'], ['z', 'undo'], ['y', 'redo'], ['insert', 'copy'],
]);

/** Exact Windows edit shortcuts; leave navigation, AltGr and ordinary typing native. */
export function editShortcut(input: Input): EditAction | undefined {
  if (input.type !== 'keyDown' || input.alt || input.meta) return undefined;
  const key = input.key.toLowerCase();
  if (input.control) {
    if (input.shift) return key === 'v' ? 'pasteAndMatchStyle' : key === 'z' ? 'redo' : undefined;
    return CONTROL_ACTIONS.get(key);
  }
  if (input.shift) return key === 'insert' ? 'paste' : key === 'delete' ? 'cut' : undefined;
  return undefined;
}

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
