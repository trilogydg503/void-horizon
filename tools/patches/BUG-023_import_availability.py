"""Use bookmark persistence independently of unrelated history save state."""
from patchlib import apply
apply('BUG-023_import_availability', [
('src/shared/browser.ts', '  total: number; invalid: number; duplicates: number; additions: number; canConfirm: boolean;', '  total: number; invalid: number; duplicates: number; additions: number; canConfirm: boolean; canChoose: boolean;'),
('src/main/bookmark-import.ts', "  private view: BookmarkImportState = { phase: 'idle', detail: '', filename: '', token: null, total: 0, invalid: 0, duplicates: 0, additions: 0, canConfirm: false, sample: [] };", "  private view: BookmarkImportState = { phase: 'idle', detail: '', filename: '', token: null, total: 0, invalid: 0, duplicates: 0, additions: 0, canConfirm: false, canChoose: false, sample: [] };"),
('src/main/bookmark-import.ts', "    this.view = { phase: 'idle', detail: '', filename: '', token: null, total: 0, invalid: 0, duplicates: 0, additions: 0, canConfirm: false, sample: [] };", "    this.view = { phase: 'idle', detail: '', filename: '', token: null, total: 0, invalid: 0, duplicates: 0, additions: 0, canConfirm: false, canChoose: false, sample: [] };"),
('src/main/bookmark-import.ts', "    if (this.view.phase !== 'ready' || !this.staged) return this.view;", "    if (this.view.phase !== 'ready' || !this.staged) return { ...this.view, canChoose: this.store.persistent };"),
('src/main/bookmark-import.ts', 'return { ...this.view, additions:', 'return { ...this.view, canChoose: this.store.persistent, additions:'),
('src/ui/browser.ts', "element<HTMLButtonElement>('bookmark-import-choose').disabled = preparing || !state.library.saved;", "element<HTMLButtonElement>('bookmark-import-choose').disabled = preparing || !preview?.canChoose;"),
])
