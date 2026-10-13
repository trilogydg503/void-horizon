"""Replace guessed window readiness/ignored taskkill with existing PID-bound HWND probe."""
from patchlib import apply

apply('BUG-057_ready_close', [
    ('test/startup-cache/close-control.ts',
     '/** Prove old taskkill refusal before HWND creation and readiness-bound WM_CLOSE. */',
     '/** Prove early taskkill can report success without closure, then guard HWND readiness. */'),
    ('test/startup-cache/close-control.ts',
     "    console.log('PASS [startup-close] PID-bound helper waits for the delayed hidden window and closes normally');",
     "    const guarded = spawn(path.join(root, 'node_modules/electron/dist/electron.exe'),\n"
     "      [path.join(__dirname, 'delayed-window.js'), `--user-data-dir=${path.join(profile, 'guard')}`],\n"
     "      { stdio: 'ignore', windowsHide: true });\n"
     "    try {\n"
     "      const delayedClose = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',\n"
     "        path.join(root, 'test/startup-cache/close-window.ps1'), '-RootId', String(guarded.pid)],\n"
     "      { encoding: 'utf8', windowsHide: true, timeout: 25000 });\n"
     "      assert.equal(delayedClose.status, 0, delayedClose.stderr);\n"
     "      const guardedCode = await new Promise<number | null>((resolve, reject) => {\n"
     "        const timer = setTimeout(() => reject(new Error('Guarded control close timeout')), 10000);\n"
     "        guarded.once('exit', (value) => { clearTimeout(timer); resolve(value); });\n"
     "      });\n"
     "      assert.equal(guardedCode, 0);\n"
     "    } finally {\n"
     "      if (guarded.exitCode === null && guarded.pid !== undefined) spawnSync('taskkill', ['/F', '/T', '/PID', String(guarded.pid)], { stdio: 'ignore', windowsHide: true });\n"
     "    }\n"
     "    console.log('PASS [startup-close] PID-bound helper waits for a second delayed hidden window and closes normally');"),
    ('test/startup-cache/delayed-window.ts',
     "    window.on('closed', () => app.quit());",
     "    console.log('FIXTURE_WINDOW_CREATED');\n    window.on('closed', () => app.quit());"),
    ('test/startup-cache/close-control.ts',
     "    assert.notEqual(old.status, 0, 'non-forced taskkill must not count as successful normal close before a window exists');\n    console.log('PASS [startup-close] old non-forced taskkill refuses the windowless fixture');",
     "    await new Promise<void>((resolve) => setTimeout(resolve, 2000));\n"
     "    assert.equal(exited, false, 'old close command did not wait for an application window');\n"
     "    console.log(`PASS [startup-close] taskkill status ${old.status} before HWND readiness leaves the fixture running`);"),
    ('test/startup-cache/close-control.ts',
     "      child.stdout.once('data', (chunk: Buffer) => {\n        clearTimeout(timer); assert.ok(chunk.toString().includes('FIXTURE_READY_WITHOUT_WINDOW')); resolve();\n      });",
     "      let startup = '';\n      const onData = (chunk: Buffer): void => {\n"
     "        startup = (startup + chunk.toString()).slice(-4096);\n"
     "        if (startup.includes('FIXTURE_READY_WITHOUT_WINDOW')) {\n"
     "          clearTimeout(timer); child.stdout.off('data', onData); resolve();\n"
     "        }\n      };\n      child.stdout.on('data', onData);"),
    ('test/startup-cache/run.ts',
     '  exited: boolean; closed: boolean; exitCode: number | null; spawnError?: string;',
     '  exited: boolean; closed: boolean; exitCode: number | null; spawnError?: string;\n'
     '  normalClose?: { status: number | null; output: string };'),
    ('test/startup-cache/run.ts',
     '  terminate(item, false); // WM_CLOSE, confined to this probe\'s own PID.',
     "  const close = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',\n"
     "    path.join(ROOT, 'test/startup-cache/close-window.ps1'), '-RootId', String(item.child.pid)],\n"
     "  { encoding: 'utf8', windowsHide: true, timeout: 25000 });\n"
     "  item.normalClose = { status: close.status, output: (close.stdout + close.stderr).slice(0, 4096) };\n"
     "  assert.equal(close.status, 0, item.label + ': ' + item.normalClose.output);"),
    ('test/startup-cache/run.ts',
     'spawnError: item.spawnError && redact(item.spawnError),',
     'spawnError: item.spawnError && redact(item.spawnError),\n'
     '    normalClose: item.normalClose && { ...item.normalClose, output: redact(item.normalClose.output) },'),
])
