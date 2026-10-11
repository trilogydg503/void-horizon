"""BUG-036: disposed/crashed frame access must produce deny-only state, never throw."""
from patchlib import apply

apply('Permission crash recovery', [
('src/main/permissions.ts', "top: contents ? permissionOrigin(contents.mainFrame.origin) ?? '' : ''", 'top: this.top(contents)'),
('src/main/permissions.ts', 'permissionOrigin(contents.mainFrame.origin) !== top', 'this.top(contents) !== top'),
('src/main/permissions.ts', '  private changed(): void {', '''  private top(contents?: WebContents): string {
    try { return contents && !contents.isDestroyed() ? permissionOrigin(contents.mainFrame.origin) ?? '' : ''; }
    catch { return ''; } // Crashed/disposed frames can throw while contents still exists.
  }
  private changed(): void {'''),
('src/main/permissions.ts', '!c.isDestroyed() && permissionOrigin(c.mainFrame.origin) === origin', 'this.top(c) === origin'),
('src/main/permissions.ts', '''    const origins = this.origins(contents); const top = permissionOrigin(contents.mainFrame.origin);
    // Request callbacks lack frame IDs. If an opaque frame has the same URL origin
    // as a live non-opaque one, fail closed instead of attributing its request to it.
    if (contents.mainFrame.framesInSubtree.some((frame) => !frame.detached && permissionOrigin(frame.url) === origin && permissionOrigin(frame.origin) !== origin)) return false;
    if (permission === 'notifications' && origin !== top) return false;
    return !!top && origins.includes(origin) && (!main || origin === top) && kinds.every((kind) => this.store.allows(top, origin, kind));''', '''    const origins = this.origins(contents); const top = this.top(contents);
    if (!top || !origins.includes(origin) || main && origin !== top) return false;
    try {
      // Request callbacks lack frame IDs. If an opaque frame has the same URL origin
      // as a live non-opaque one, fail closed instead of attributing its request to it.
      if (contents.mainFrame.framesInSubtree.some((frame) => !frame.detached && permissionOrigin(frame.url) === origin && permissionOrigin(frame.origin) !== origin)) return false;
    } catch { return false; }
    if (permission === 'notifications' && origin !== top) return false;
    return kinds.every((kind) => this.store.allows(top, origin, kind));'''),
])
