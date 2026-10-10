"""BUG-004: make an intermittent shell-suite hang identify the pending step.

Test-harness diagnostics only; this does not fix the hang. The suite-level
timeout now reports the current stage and live tab state.
"""
from patchlib import apply

SHELL = 'test/shell/run.ts'

apply('BUG-004', [
    (SHELL,
     "function pass(name: string): void { results.push(name); console.log(`PASS [shell] ${name}`); }\n",
     "// BUG-004 diagnostics: name the pending step and its live state if the suite times out.\n"
     "let stage = 'startup';\n"
     "let stageDetail = (): string => '';\n"
     "function enter(name: string, detail: () => string = () => ''): void { stage = name; stageDetail = detail; }\n"
     "function pass(name: string): void { results.push(name); console.log(`PASS [shell] ${name}`); enter(`after: ${name}`); }\n"),
    (SHELL,
     "    await command({ action: 'activate', id: second.id });\n"
     "    second.contents.sendInputEvent({ type: 'mouseDown', x: 30, y: 30, button: 'left', clickCount: 1 });\n",
     "    enter('beforeunload: arm handler', () => `destroyed=${second.contents.isDestroyed()} tabs=${shell.tabs.all.length}`);\n"
     "    await command({ action: 'activate', id: second.id });\n"
     "    second.contents.sendInputEvent({ type: 'mouseDown', x: 30, y: 30, button: 'left', clickCount: 1 });\n"),
    (SHELL,
     "      await command({ action: 'close', id: second.id });\n"
     "      assert.equal(prompts, 1);\n",
     "      const closeDetail = (): string => `prompts=${prompts} destroyed=${second.contents.isDestroyed()} tabs=${shell.tabs.all.length}`;\n"
     "      enter('beforeunload: close, Stay', closeDetail);\n"
     "      await command({ action: 'close', id: second.id });\n"
     "      assert.equal(prompts, 1);\n"),
    (SHELL,
     "      dialog.showMessageBoxSync = () => 1;\n"
     "      await command({ action: 'close', id: second.id });\n",
     "      dialog.showMessageBoxSync = () => 1;\n"
     "      enter('beforeunload: close, Leave', closeDetail);\n"
     "      await command({ action: 'close', id: second.id });\n"),
    (SHELL,
     "const timeout = setTimeout(() => { console.error('Shell tests timed out'); app.exit(1); }, 60000);\n",
     "const timeout = setTimeout(() => {\n"
     "  let detail: string;\n"
     "  try { detail = stageDetail(); } catch (error: unknown) { detail = `detail unavailable: ${String(error)}`; }\n"
     "  console.error(`Shell tests timed out during: ${stage}${detail ? ` (${detail})` : ''}`);\n"
     "  app.exit(1);\n"
     "}, 60000);\n"),
])
