"""BUG-132: a minimized window reports 0x0 content bounds, and layout applied them to the views.

Page events and state updates while minimized shrank the toolbar and page views to nothing, and
nothing laid them out again on restore, so the window stayed blank until a manual resize.
Layout now keeps the existing bounds while minimized and runs again when the window returns.
'maximize' is included because a window minimized from maximized does not come back with 'restore'
in every path, and a tab activated while minimized still needs this window's size.

Run: python "tools\\patches\\BUG-132_minimized_layout.py"  (idempotent)
"""
from patchlib import apply

apply('BUG-132_minimized_layout', [
    ('src/main/browser-shell.ts',
     """    this.window.on('resize', layout);
    layout();
""",
     """    this.window.on('resize', layout);
    // BUG-132: restoring from minimized raises no resize, so state changed meanwhile applies here.
    this.window.on('restore', layout);
    this.window.on('maximize', layout);
    layout();
"""),
    ('src/main/browser-shell.ts',
     """  private layoutUi(): void {
    if (this.window.isDestroyed()) return;
""",
     """  private layoutUi(): void {
    // BUG-132: a minimized window reports 0x0 content bounds; the view keeps its size until restore.
    if (this.window.isDestroyed() || this.window.isMinimized()) return;
"""),
    ('src/main/tabs.ts',
     """    window.on('resize', this.onResize);
  }
""",
     """    window.on('resize', this.onResize);
    // BUG-132: restoring from minimized raises no resize, so a tab activated meanwhile is sized here.
    window.on('restore', this.onResize);
    window.on('maximize', this.onResize);
  }
"""),
    ('src/main/tabs.ts',
     """    this.window.off('resize', this.onResize);
""",
     """    this.window.off('resize', this.onResize);
    this.window.off('restore', this.onResize);
    this.window.off('maximize', this.onResize);
"""),
    ('src/main/tabs.ts',
     """    const { width, height } = this.window.getContentBounds();
    for (const tab of this.tabs.values()) {
      const isActive = tab.id === this.activeId && !tab.restorePending && !isFreshTab(tab);
      if (isActive) {
""",
     """    const { width, height } = this.window.getContentBounds();
    // BUG-132: a minimized window reports 0x0 content bounds; views keep their size until restore.
    const minimized = this.window.isMinimized();
    for (const tab of this.tabs.values()) {
      const isActive = tab.id === this.activeId && !tab.restorePending && !isFreshTab(tab);
      if (isActive && !minimized) {
"""),
])
