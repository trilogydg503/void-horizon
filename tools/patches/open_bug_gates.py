"""Add remaining-bug gate commands and BUG-065 lifecycle evidence. Replay only this script."""
from patchlib import apply

apply('Open bug gates', [
    ('package.json',
     '    "test:beforeunload": "electron out/test/beforeunload/run.js",\n',
     '    "test:beforeunload": "electron out/test/beforeunload/run.js",\n'
     '    "test:open-bugs": "npm run build && node out/test/open-bugs/run.js",\n'
     '    "test:open-bugs:native": "electron out/test/open-bugs/native.js",\n'),
    ('test/beforeunload/run.ts',
     "      await shell.tabs.navigate(tab, `${fixture.origin('site')}/media.html?t=beforeunload`);\n      const lifecycle: NodeJS.EventEmitter = tab.contents;",
     "      const identity = `tab=${tab.id} wc=${tab.contents.id} owner=${shell.window.id}`;\n"
     "      record(`created ${identity}`);\n"
     "      tab.contents.on('render-process-gone', (_event, details) => record(`${identity} renderer gone ${details.reason} exit=${details.exitCode}`));\n"
     "      tab.contents.on('destroyed', () => record(`${identity} destroyed`));\n"
     "      tab.contents.on('before-input-event', (_event, input) => record(`${identity} input ${input.type} key=${input.key}`));\n"
     "      stage += ' arming navigation';\n"
     "      await shell.tabs.navigate(tab, `${fixture.origin('site')}/media.html?t=beforeunload`);\n"
     "      record(`${identity} navigation complete destroyed=${tab.contents.isDestroyed()}`);\n"
     "      stage += ' arming media';\n"
     "      const lifecycle: NodeJS.EventEmitter = tab.contents;"),
    ('test/beforeunload/run.ts',
     "      lifecycle.on('destroyed', () => record('destroyed'));\n",
     "      // Destruction is already traced before navigation, with tab/owner identity.\n"),
    ('test/beforeunload/run.ts',
     "  const original = dialog.showMessageBoxSync.bind(dialog);\n",
     "  shell.window.on('close', () => record(`owner=${shell.window.id} close requested`));\n"
     "  shell.window.once('closed', () => record('fixture owner closed'));\n"
     "  const original = dialog.showMessageBoxSync.bind(dialog);\n"),
])
