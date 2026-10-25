"""Trace unexpected fixture closes without changing production lifecycle behavior."""
from patchlib import apply

apply('BUG-065 close attribution', [
    ('test/beforeunload/run.ts',
     "const record = (event: string): void => { trace.push(`${stage}: ${event}`); if (trace.length > 80) trace.shift(); };",
     "const record = (event: string): void => { trace.push(`${Math.round(performance.now())}ms ${stage}: ${event}`); if (trace.length > 80) trace.shift(); };\n"
     "const control = process.argv.find(arg => arg.startsWith('--diagnostic-close='))?.split('=')[1];\n"
     "if (control !== undefined && !['main', 'shortcut', 'ipc'].includes(control)) throw new Error('Unknown diagnostic close control');\n"
     "function source(label: string): void {\n"
     "  record(`source ${label}\\n${new Error('fixture close call').stack?.split('\\n').slice(2, 8).join('\\n')}`);\n"
     "}"),
    ('test/beforeunload/run.ts',
     "  shell.window.on('close', () => record(`owner=${shell.window.id} close requested`));",
     "  // Fixture-only observers preserve the exact original method return values.\n"
     "  // A late IPC/shortcut/manager call must be distinguishable from native destruction.\n"
     "  const originalCommand = shell.command.bind(shell);\n"
     "  shell.command = payload => {\n"
     "    if (payload.action === 'close') source(`command close tab=${payload.id}`);\n"
     "    return originalCommand(payload);\n"
     "  };\n"
     "  const originalCloseTab = shell.tabs.closeTab.bind(shell.tabs);\n"
     "  shell.tabs.closeTab = id => { source(`closeTab tab=${id}`); return originalCloseTab(id); };\n"
     "  shell.ui.webContents.on('before-input-event', (_event, input) => record(`UI input ${input.type} key=${input.key} control=${input.control} shift=${input.shift} alt=${input.alt}`));\n"
     "  shell.ui.webContents.on('input-event', (_event, input) => record(`UI native input ${input.type}`));\n"
     "  shell.window.on('close', () => record(`owner=${shell.window.id} close requested`));"),
    ('test/beforeunload/run.ts',
     "      tab.contents.on('before-input-event', (_event, input) => record(`${identity} input ${input.type} key=${input.key}`));",
     "      tab.contents.on('before-input-event', (_event, input) => record(`${identity} input ${input.type} key=${input.key} control=${input.control} shift=${input.shift} alt=${input.alt}`));\n"
     "      tab.contents.on('input-event', (_event, input) => record(`${identity} native input ${input.type}`));\n"
     "      const nativeClose = tab.contents.close.bind(tab.contents);\n"
     "      tab.contents.close = options => { source(`contents.close ${identity}`); nativeClose(options); };"),
    ('test/beforeunload/run.ts',
     "      await wait(() => tab.contents.isCurrentlyAudible());\n      return tab;",
     "      if (control !== undefined) {\n"
     "        // Positive controls deliberately recreate the destroyed-during-arm symptom.\n"
     "        // They prove attribution, not the cause of the historical failure.\n"
     "        choice = 1;\n"
     "        if (control === 'main') await shell.tabs.closeTab(tab.id);\n"
     "        else if (control === 'ipc') await command({ action: 'close', id: tab.id });\n"
     "        else {\n"
     "          tab.contents.focus();\n"
     "          tab.contents.sendInputEvent({ type: 'keyDown', keyCode: 'W', modifiers: ['control'] });\n"
     "          tab.contents.sendInputEvent({ type: 'keyUp', keyCode: 'W', modifiers: ['control'] });\n"
     "          await wait(() => tab.contents.isDestroyed());\n"
     "        }\n"
     "      }\n"
     "      await wait(() => {\n"
     "        assert.equal(tab.contents.isDestroyed(), false, `Fixture tab destroyed while arming media: ${identity}`);\n"
     "        return tab.contents.isCurrentlyAudible();\n"
     "      });\n"
     "      return tab;"),
    ('test/beforeunload/run.ts',
     "  .catch((error: unknown) => { console.error(error, trace.join('\\n')); app.exit(1); });",
     "  .catch((error: unknown) => {\n"
     "    const evidence = path.join(ROOT, `test-results/beforeunload-failure-${process.pid}-${Date.now()}.json`);\n"
     "    try { fs.writeFileSync(evidence, JSON.stringify({ stage, control, error: String(error), trace, runtime: process.versions }, null, 2)); }\n"
     "    catch (writeError) { console.error('Could not save fixture failure evidence', writeError); }\n"
     "    console.error(error, trace.join('\\n')); console.error(`Fixture failure evidence: ${evidence}`); app.exit(1);\n"
     "  });"),
])
