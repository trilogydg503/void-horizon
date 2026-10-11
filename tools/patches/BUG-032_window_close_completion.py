"""Join window cancellation completion before settling an overlapping tab command."""
from patchlib import apply

apply('BUG-032', [
('src/main/browser-shell.ts', '  private closing = false;', '  private closing = false;\n  private windowClose: Promise<void> | undefined;'),
('src/main/browser-shell.ts', '      void this.tabs.closeAll().then(() => {', '      this.windowClose = this.tabs.closeAll().then(() => {'),
('src/main/browser-shell.ts', '        else { this.saveTabs(); this.savedSession?.flush(); }\n      });', '        else { this.saveTabs(); this.savedSession?.flush(); }\n      }).finally(() => { this.closing = false; this.windowClose = undefined; });'),
('src/main/browser-shell.ts', '          await this.tabs.closeTab(command.id);', '          await this.tabs.closeTab(command.id);\n          // A tab Stay is not completion of an overlapping window close. Join its\n          // continuation so the next explicit close cannot be dropped as in-flight.\n          await this.windowClose;'),
('test/beforeunload/run.ts', '    assert.equal((await read()).token, initial.token);\n    assert.equal(retained.contents.isCurrentlyAudible(), true);\n    pass(\'window close overlapping', '    // No extra renderer round-trip: immediately retry after the completed command.\n    assert.equal(retained.contents.isCurrentlyAudible(), true);\n    pass(\'window close overlapping'),
])
