"""Regressions for BUG-005, BUG-006 and BUG-007 (shell tests + a slow fixture route).

Apply before the fix scripts to observe each regression fail on the Phase 1a code.
"""
from patchlib import apply

SHELL = 'test/shell/run.ts'
SERVER = 'test/fixtures/server.ts'

apply('BUG-005..007 regressions', [
    (SERVER,
     "    switch (route) {\n"
     "      case 'site/sw.js':\n",
     "    switch (route) {\n"
     "      case 'site/slow.html':\n"
     "        // Held open so shell tests can act while a main-frame load is pending.\n"
     "        setTimeout(() => {\n"
     "          if (res.destroyed) return;\n"
     "          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });\n"
     "          res.end('<!doctype html><title>slow</title>');\n"
     "        }, 4000);\n"
     "        return;\n"
     "      case 'site/sw.js':\n"),
    (SHELL,
     "    pass('search provider changes locally without reloading pages');\n",
     "    pass('search provider changes locally without reloading pages');\n"
     "\n"
     "    // BUG-006: Escape in the address bar discards an edit before it stops a loading page.\n"
     "    void shell.tabs.navigate(first, `${fixture.origin('site')}/slow.html?t=escape`).catch(() => undefined);\n"
     "    await wait(() => first.contents.isLoading() && fixture.seen('escape').length > 0);\n"
     "    ui.focus();\n"
     "    await evaluate(ui, \"{ const a = document.getElementById('address'); a.focus(); a.value = 'escape draft'; a.dispatchEvent(new Event('input')); }\");\n"
     "    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });\n"
     "    ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });\n"
     "    await wait(async () => evaluate<boolean>(ui, \"document.getElementById('address').value !== 'escape draft'\"));\n"
     "    assert.equal(first.contents.isLoading(), true);\n"
     "    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });\n"
     "    ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });\n"
     "    await wait(() => !first.contents.isLoading());\n"
     "    pass('Escape discards an address edit first, then stops loading');\n"),
    (SHELL,
     "    await command({ action: 'new-tab' });\n"
     "    const second = shell.tabs.active!;\n",
     "    // BUG-007: status messages belong to the tab that produced them.\n"
     "    assert.doesNotMatch((await command({ action: 'new-tab' })).message, /separate network/);\n"
     "    const second = shell.tabs.active!;\n"),
    (SHELL,
     "    await command({ action: 'activate', id: first.id });\n"
     "    assert.equal(first.view.getBounds().y, 132);\n",
     "    assert.match((await command({ action: 'activate', id: first.id })).message, /separate network/);\n"
     "    assert.equal(first.view.getBounds().y, 132);\n"),
    (SHELL,
     "    pass('new tabs inherit protection; activation reserves browser chrome');\n",
     "    pass('new tabs inherit protection and their own status; activation reserves browser chrome');\n"),
    (SHELL,
     "    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });\n",
     "    // BUG-005: a window close that starts while the last tab unloads must still close the window.\n"
     "    const raceShell = new BrowserShell(ROOT, profile);\n"
     "    await raceShell.open();\n"
     "    const raceTab = raceShell.tabs.active!;\n"
     "    const closingTab = raceShell.command({ action: 'close', id: raceTab.id });\n"
     "    raceShell.window.close();\n"
     "    await closingTab;\n"
     "    await wait(() => raceShell.window.isDestroyed());\n"
     "    assert.equal(raceTab.contents.isDestroyed(), true);\n"
     "    pass('closing the window while its last tab closes does not reopen a tab');\n"
     "\n"
     "    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });\n"),
])
