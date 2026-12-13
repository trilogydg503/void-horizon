"""BUG-149: the shell suite's tab-drag stage failed at random while the real mouse pointer rested over the test window.
Chromium reports the resting pointer to the window (no button down) after layout changes; that ended the injected
drag. The stage now moves its own window beside the real pointer first. The pointer itself is never moved.

Run: python "tools\\patches\\BUG-149_drag_stage_real_cursor.py"  (idempotent)
"""
from patchlib import apply

apply('BUG-149_drag_stage_real_cursor', [
    ('test/shell/run.ts',
     "import { app, dialog, Menu, session, WebContentsView, type WebContents } from 'electron';",
     "import { app, dialog, Menu, screen, session, WebContentsView, type WebContents } from 'electron';"),
    ('test/shell/run.ts',
     "    enter('tab rearrangement', () => `order=${shell.tabs.all.map((tab) => tab.id).join(',')}`);\n",
     "    enter('tab rearrangement', () => `order=${shell.tabs.all.map((tab) => tab.id).join(',')}`);\n"
     "    // BUG-149: a real pointer resting over this window is reported to it mid-drag with no button down, which ends\n"
     "    // the injected drag. Put the window beside the pointer (partly off screen is fine); never move the pointer.\n"
     "    const placed = shell.window.getBounds();\n"
     "    const pointer = screen.getCursorScreenPoint();\n"
     "    const beside = pointer.x < placed.x + placed.width / 2 ? pointer.x + 24 : pointer.x - placed.width - 24;\n"
     "    shell.window.setBounds({ ...placed, x: beside });\n"
     "    await delay(200);\n"
     "    const moved = shell.window.getBounds();\n"
     "    assert.ok(pointer.x < moved.x || pointer.x >= moved.x + moved.width, 'the test window is beside the real pointer');\n"),
    ('test/shell/run.ts',
     "    assert.deepEqual(order(), startOrder);\n    pass('tabs rearrange by mouse drag",
     "    assert.deepEqual(order(), startOrder);\n    shell.window.setBounds(placed);\n    await delay(200);\n"
     "    pass('tabs rearrange by mouse drag"),
])
