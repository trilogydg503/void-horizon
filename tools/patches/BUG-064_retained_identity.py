"""Never adopt or move another file substituted while the Save again dialog is open."""
from patchlib import apply

apply('BUG-064 retained-file identity guard', [
    ('src/main/downloads.ts', "    if (entry.retainedId === undefined || fileId(entry.state.path) !== entry.retainedId) throw new Error('The retained download is no longer available');", "    if (entry.retainedId === undefined || !this.retainedAvailable(entry)) { handlers.changed(); throw new Error('The retained download is no longer available'); }"),
    ('src/main/downloads.ts', '    const source = entry.staging ?? entry.state.path;\n    let placed:', '    const source = entry.staging ?? entry.state.path;\n    if (!this.retainedAvailable(entry)) return;\n    let placed:'),
    ('src/main/downloads.ts', '''  private retainForSave(entry: Entry, reason: string): void {
    const source = entry.staging ?? entry.state.path;''', '''  private retainedAvailable(entry: Entry): boolean {
    if (entry.retainedId === undefined || fileId(entry.state.path) === entry.retainedId) return true;
    entry.state.status = 'interrupted'; entry.state.path = ''; entry.state.choosing = false;
    entry.state.detail = 'The retained download was moved or replaced. Nothing was saved; request the file again from the page.';
    entry.retainedId = undefined; entry.choice = undefined;
    return false;
  }

  private retainForSave(entry: Entry, reason: string): void {
    if (!this.retainedAvailable(entry)) return;
    const source = entry.staging ?? entry.state.path;'''),
])
