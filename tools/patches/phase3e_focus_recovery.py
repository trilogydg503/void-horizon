"""Capture ancestry before state rendering removes focused bookmark/tab rows."""
from patchlib import apply

if __name__ == '__main__':
    apply('phase3e_focus_recovery', [
        ('src/ui/browser.ts', "before.element?.closest('#tabs') && !before.element.isConnected",
         'before.inTabs && before.element && !before.element.isConnected'),
        ('tools/patches/phase3e_accessibility.py', "before.element?.closest('#tabs') && !before.element.isConnected",
         'before.inTabs && before.element && !before.element.isConnected'),
    ])
