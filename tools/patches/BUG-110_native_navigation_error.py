"""Report native main-frame load failures even when Electron resolves loadURL early."""
from patchlib import apply

apply('BUG-110 native navigation errors', [
    ('src/main/tabs.ts',
     "    contents.on('did-frame-finish-load', changed);\n",
     "    contents.on('did-frame-finish-load', changed);\n"
     "    // BUG-110: Electron 45 can resolve loadURL before a subsequent load fails.\n"
     "    // Native failure events also cover page links and history navigations.\n"
     "    contents.on('did-fail-load', (_event, code, description, _url, isMainFrame) => {\n"
     "      if (isMainFrame && code !== -3 && this.tabs.get(tab.id) === tab) {\n"
     "        this.options.onNavigationError?.(tab, Object.assign(new Error(description), { code: description }));\n"
     "      }\n"
     "    });\n"),
    ('src/main/tabs.ts',
     "    // Electron 44.7.2 emits this internal marker after Chromium's response (upstream\n"
     "    // emitter unchanged from 44.7.0, reverified 2026-10-15). It is\n",
     "    // Electron 45.0.0 retains this internal marker after Chromium's response;\n"
     "    // its interactive veto moved to C++ (reviewed 2026-10-26). It is\n"),
    ('test/https/run.ts',
     "    stage = 'certificate refusal UX';\n",
     "    // BUG-110 negative control: a failed child must not label its healthy top page failed.\n"
     "    stage = 'subframe certificate refusal';\n"
     "    const childUrl = `${rogue.origin('site')}/basic.html?t=rogue-child`;\n"
     "    const top = shell.tabs.active!.contents; let childFailed = false;\n"
     "    const failedChild = (_event: Electron.Event, code: number, _description: string, failedUrl: string, main: boolean): void => {\n"
     "      if (!main && code === -202 && failedUrl === childUrl) childFailed = true;\n"
     "    };\n"
     "    top.on('did-fail-load', failedChild);\n"
     "    try {\n"
     "      await top.executeJavaScript(`{ const child = document.createElement('iframe'); child.id = 'bad-certificate'; child.src = ${JSON.stringify(childUrl)}; document.body.append(child); }`);\n"
     "      await wait(() => childFailed);\n"
     "      assert.equal(rogue.seen('rogue-child').length, 0);\n"
     "      assert.doesNotMatch(shell.state().message, /Page could not load/);\n"
     "      await top.executeJavaScript(\"document.getElementById('bad-certificate').remove()\");\n"
     "    } finally { top.off('did-fail-load', failedChild); }\n"
     "    pass('a native subframe certificate failure stays blocked without marking the healthy top-level page failed');\n\n"
     "    stage = 'certificate refusal UX';\n"),
])
