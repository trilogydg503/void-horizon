"""BUG-146 regression stage in the restart suite (test/restore/run.ts).

Through the production window manager (BrowserWindows + WindowPlacementStore) in real
windows: the first window opens at the full-height default; a moved/resized window is
saved on close and restored; Maximize is saved and restored with the restored bounds;
a private window cascades beside the maximized normal window and writes nothing; saved
bounds hanging off the bottom of the screen open fully on screen.

Run: python "tools\\patches\\BUG-146_window_placement_tests.py"
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patchlib import apply  # noqa: E402

RESTORE = 'test/restore/run.ts'

HUNKS = [
    (RESTORE,
     "import { app, dialog, type WebContents } from 'electron';\n"
     "import { BrowserShell } from '../../src/main/browser-shell';\n",
     "import { app, dialog, screen, type WebContents } from 'electron';\n"
     "import { BrowserShell } from '../../src/main/browser-shell';\n"
     "import { BrowserWindows } from '../../src/main/browser-windows';\n"
     "import { CASCADE, defaultBounds, WINDOW_FILE, WindowPlacementStore, type Rect } from '../../src/main/window-placement';\n"),
    (RESTORE,
     "    stage = 'private isolation';\n",
     "    stage = 'window placement (BUG-146)';\n"
     "    const placed = path.join(temporary, 'placement'); fs.mkdirSync(placed);\n"
     "    const placementFile = path.join(placed, WINDOW_FILE);\n"
     "    const area = screen.getPrimaryDisplay().workArea;\n"
     "    const manager = (): BrowserWindows => new BrowserWindows(ROOT, createNormalProfile(shield, `persist:restore-${++serial}`), status, { placement: WindowPlacementStore.open(placed) });\n"
     "    const near = (actual: Rect, expected: Rect): void => {\n"
     "      for (const key of ['x', 'y', 'width', 'height'] as const) assert.ok(Math.abs(actual[key] - expected[key]) <= 2, `${key}: ${JSON.stringify(actual)} vs ${JSON.stringify(expected)}`);\n"
     "    };\n"
     "    const savedPlacement = (): { bounds: Rect; maximized: boolean } => JSON.parse(fs.readFileSync(placementFile, 'utf8')) as { bounds: Rect; maximized: boolean };\n"
     "    let windows = manager(); let normal = await windows.revealNormal(); shells.push(normal);\n"
     "    near(normal.window.getBounds(), defaultBounds(area)); assert.equal(normal.window.isMaximized(), false);\n"
     "    // On a work area at least 800 tall (the owner's is 852) the page area clears YouTube's 632 px Shorts minimum.\n"
     "    if (area.height >= 800) assert.ok(normal.window.getContentBounds().height - 132 >= 632, `page height ${normal.window.getContentBounds().height - 132}`);\n"
     "    const chosen = { x: area.x + 40, y: area.y + 30, width: 900, height: 600 };\n"
     "    normal.window.setBounds(chosen); await delay(200);\n"
     "    await destroyed(normal, true);\n"
     "    near(savedPlacement().bounds, chosen); assert.equal(savedPlacement().maximized, false);\n"
     "    windows = manager(); normal = await windows.revealNormal(); shells.push(normal);\n"
     "    near(normal.window.getBounds(), chosen);\n"
     "    normal.window.maximize(); await wait(() => normal.window.isMaximized()); await delay(150);\n"
     "    await destroyed(normal, true);\n"
     "    near(savedPlacement().bounds, chosen); assert.equal(savedPlacement().maximized, true);\n"
     "    windows = manager(); normal = await windows.revealNormal(); shells.push(normal);\n"
     "    await wait(() => normal.window.isMaximized() && normal.window.isVisible());\n"
     "    near(normal.window.getNormalBounds(), chosen);\n"
     "    const placementBytes = fs.readFileSync(placementFile);\n"
     "    const privateShell = await windows.openPrivate(); shells.push(privateShell);\n"
     "    await wait(() => privateShell.window.isMaximized() && privateShell.window.isVisible());\n"
     "    near(privateShell.window.getNormalBounds(), { ...chosen, x: chosen.x + CASCADE, y: chosen.y + CASCADE });\n"
     "    await destroyed(privateShell, true); await windows.privateClosed(privateShell);\n"
     "    assert.deepEqual(fs.readFileSync(placementFile), placementBytes);\n"
     "    await destroyed(normal, true);\n"
     "    fs.writeFileSync(placementFile, JSON.stringify({ schema: 1, bounds: { x: area.x + 40, y: area.y + area.height - 100, width: 900, height: 600 }, maximized: false }));\n"
     "    windows = manager(); normal = await windows.revealNormal(); shells.push(normal);\n"
     "    near(normal.window.getBounds(), { x: area.x + 40, y: area.y + area.height - 600, width: 900, height: 600 });\n"
     "    await destroyed(normal, true);\n"
     "    pass('BUG-146: the first window fills the work-area height; size, position and Maximize are saved on close and restored; private windows cascade and save nothing; off-screen bounds open on screen');\n\n"
     "    stage = 'private isolation';\n"),
]

if __name__ == '__main__':
    apply('BUG-146_window_placement_tests', HUNKS)
