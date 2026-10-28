"""BUG-121: on a new tab, a synthetic Shift+F10 is occasionally lost before Chromium raises any
context-menu event (the failing log has no 'fixture paste availability' line for the closing tab;
passing runs do). The fixture now counts context-menu events per WebContents. A keyboard menu
resends Shift+F10 once only when no event at all arrived within 1.5 s, and logs that it did.
A menu the app received but refused to show still fails the stage; the 10 s bound is unchanged.

Run: python "tools\\patches\\BUG-121_menu_key_resend.py"  (idempotent)
"""
from patchlib import apply

FILE = 'test/text-editing/checks.ts'

COUNTER_OLD = "  const pageOwnsKeys = new WeakSet<WebContents>();\n"
COUNTER_NEW = (
    "  const pageOwnsKeys = new WeakSet<WebContents>();\n"
    "  const menuEvents = new WeakMap<WebContents, number>(); // BUG-121: did Chromium raise the menu at all?\n"
)

COUNT_OLD = (
    "    contents.prependListener('context-menu', (_menuEvent: Electron.Event, params: ContextMenuParams) => {\n"
    "      console.log('CHECK [fixture paste availability]', params.isEditable, params.editFlags.canPaste, clipboardAvailable);\n"
)
COUNT_NEW = (
    "    contents.prependListener('context-menu', (_menuEvent: Electron.Event, params: ContextMenuParams) => {\n"
    "      menuEvents.set(contents, (menuEvents.get(contents) ?? 0) + 1);\n"
    "      console.log('CHECK [fixture paste availability]', params.isEditable, params.editFlags.canPaste, clipboardAvailable);\n"
)

KEY_OLD = (
    "      } else {\n"
    "        contents.sendInputEvent({ type: 'keyDown', keyCode: 'F10', modifiers: ['shift'] });\n"
    "        contents.sendInputEvent({ type: 'keyUp', keyCode: 'F10', modifiers: ['shift'] });\n"
    "      }\n"
)
KEY_NEW = (
    "      } else {\n"
    "        // BUG-121: a Shift+F10 sent while a new tab's focus settles can be lost before Chromium\n"
    "        // raises any context-menu event. Resend once only then; a menu the app refused still fails.\n"
    "        const events = menuEvents.get(contents) ?? 0;\n"
    "        const shiftF10 = (): void => {\n"
    "          contents.sendInputEvent({ type: 'keyDown', keyCode: 'F10', modifiers: ['shift'] });\n"
    "          contents.sendInputEvent({ type: 'keyUp', keyCode: 'F10', modifiers: ['shift'] });\n"
    "        };\n"
    "        shiftF10();\n"
    "        const end = Date.now() + 1500;\n"
    "        while (Date.now() < end && (menuEvents.get(contents) ?? 0) === events) await delay(25);\n"
    "        if ((menuEvents.get(contents) ?? 0) === events) {\n"
    "          console.log('CHECK [BUG-121] no context-menu event 1500 ms after Shift+F10; resending once', contents.isFocused(), contents.focusedFrame === contents.mainFrame);\n"
    "          shiftF10();\n"
    "        }\n"
    "      }\n"
)

apply('BUG-121_menu_key_resend', [
    (FILE, COUNTER_OLD, COUNTER_NEW),
    (FILE, COUNT_OLD, COUNT_NEW),
    (FILE, KEY_OLD, KEY_NEW),
])
