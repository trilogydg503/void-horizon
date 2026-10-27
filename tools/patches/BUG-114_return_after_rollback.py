"""BUG-114: after an owner-chosen "Use previous version", offer an explicit, confirmed
"Return to <version>" that re-verifies the share's signed release and the kept folder
through the normal check/download path, then waits for the owner's Restart.

- Automatic checks still never download a version the owner switched back from.
- A version that failed to start (helper result `reverted`) is never offered again.
- Stale "switched back" text disappears once the newer version runs again.

Run: python "tools\\patches\\BUG-114_return_after_rollback.py"  (idempotent)
"""
from patchlib import apply

UPDATER = 'src/main/update/app-updater.ts'
SHARED = 'src/shared/browser.ts'
SHELL = 'src/main/browser-shell.ts'
HTML = 'src/ui/index.html'
UI = 'src/ui/browser.ts'
UNIT = 'test/unit/update-install-config.test.ts'
NATIVE = 'test/app-update/run.ts'
UPDATES_DOC = 'docs/UPDATES.md'

hunks = [
    # Shared state and command shape.
    (SHARED,
     "  /** The kept older version Use previous version switches to; '' when none. */\n  previous: string;\n",
     "  /** The kept older version Use previous version switches to; '' when none. */\n  previous: string;\n"
     "  /** BUG-114: the newer version the owner switched back from; Return re-verifies it. '' when none. */\n  returnTo: string;\n"),
    (SHARED,
     "  | { action: 'app-update-check' | 'app-update-restart' | 'app-update-rollback' }\n",
     "  | { action: 'app-update-check' | 'app-update-restart' | 'app-update-rollback' | 'app-update-return' }\n"),
    (SHARED,
     "    case 'app-update-check': case 'app-update-restart': case 'app-update-rollback':\n",
     "    case 'app-update-check': case 'app-update-restart': case 'app-update-rollback': case 'app-update-return':\n"),

    # Updater.
    (UPDATER,
     "  private readonly skip: string;\n",
     "  private readonly skip: string;\n  private readonly returnable: string;\n"),
    (UPDATER,
     "    this.skip = result && (result.outcome === 'reverted' || result.outcome === 'rolled-back') && compareVersions(result.version, options.version) > 0 ? result.version : '';\n",
     "    this.skip = result && (result.outcome === 'reverted' || result.outcome === 'rolled-back') && compareVersions(result.version, options.version) > 0 ? result.version : '';\n"
     "    // BUG-114: only an owner-chosen rollback can be undone, and only by an explicit Return.\n"
     "    this.returnable = result?.outcome === 'rolled-back' && this.skip === result.version ? result.version : '';\n"),
    (UPDATER,
     "      previous: this.installation?.previous ?? '', lastResult:",
     "      previous: this.installation?.previous ?? '', returnTo: this.returnable, lastResult:"),
    (UPDATER,
     "  async check(): Promise<void> {\n    if (!this.ready() || this.worker",
     "  async check(): Promise<void> { await this.checkFor(this.skip); }\n"
     "\n"
     "  /** BUG-114: after a confirmation, check again without skipping the version the owner switched back from. */\n"
     "  async returnToNewer(): Promise<void> {\n"
     "    const version = this.current.returnTo;\n"
     "    if (!this.ready() || !version || this.pending || this.worker || ['checking', 'downloading', 'ready', 'restarting'].includes(this.current.status)) throw new Error('No version to return to');\n"
     "    const detail = [`VOID HORIZON checks the share's signed ${version} again and verifies every kept file before anything changes. You then choose Restart to switch; nothing restarts on its own.`,\n"
     "      `Automatic checks never download a version you switched back from; only Return to ${version} does.`].join('\\n\\n');\n"
     "    if (!await this.options.confirm(`Return to VOID HORIZON ${version}?`, detail, 'Return')) return;\n"
     "    await this.checkFor('');\n"
     "  }\n"
     "\n"
     "  private async checkFor(skip: string): Promise<void> {\n"
     "    if (!this.ready() || this.worker"),
    (UPDATER,
     "      const reply = await this.run('check', CHECK_TIMEOUT_MS, () => undefined);\n",
     "      const reply = await this.run('check', CHECK_TIMEOUT_MS, () => undefined, skip);\n"),
    (UPDATER,
     "      else if (result.kind === 'skipped') this.set({ status: 'current', detail: `The share offers ${result.version}, which was rolled back or did not start. Waiting for a newer release.` });\n",
     "      else if (result.kind === 'skipped') this.set({ status: 'current', detail: result.version === this.current.returnTo\n"
     "        ? `The share offers ${result.version}, which you switched back from. Automatic checks do not download it again; choose Return to ${result.version} to go back to it.`\n"
     "        : `The share offers ${result.version}, which did not start. Waiting for a newer release.` });\n"),
    (UPDATER,
     "        });\n        if (done.type !== 'downloaded') throw new Error('unexpected reply');\n        this.set({ status: 'ready', pending: done.version, progress: 1,\n",
     "        }, skip);\n        if (done.type !== 'downloaded') throw new Error('unexpected reply');\n        this.set({ status: 'ready', pending: done.version, progress: 1, returnTo: '',\n"),
    (UPDATER,
     "Version ${this.options.version} stays on disk and is not offered again; a newer release will be.`,",
     "Version ${this.options.version} stays on disk. Automatic checks will not download it again; About then offers Return to ${this.options.version}.`,"),
    (UPDATER,
     "  private run(op: WorkerRequest['op'], idleMs: number, onProgress: (progress: { done: number; total: number }) => void): Promise<WorkerReply> {\n",
     "  private run(op: WorkerRequest['op'], idleMs: number, onProgress: (progress: { done: number; total: number }) => void, skip: string): Promise<WorkerReply> {\n"),
    (UPDATER,
     "installed: this.options.version, skip: this.skip, root:",
     "installed: this.options.version, skip, root:"),
    (UPDATER,
     "      case 'reverted': return `Version ${result.version} did not start on ${at}, so VOID HORIZON went back to ${result.previous}. It is not offered again; a newer release will be.`;\n"
     "      case 'rolled-back': return `You switched back from ${result.version} to ${result.previous} on ${at}. ${result.version} is not offered again; a newer release will be.`;\n",
     "      // Once the newer version runs again (BUG-114 Return or a reinstall), these notes are stale.\n"
     "      case 'reverted': return compareVersions(result.version, this.options.version) > 0 ? `Version ${result.version} did not start on ${at}, so VOID HORIZON went back to ${result.previous}. It is not offered again; a newer release will be.` : '';\n"
     "      case 'rolled-back': return compareVersions(result.version, this.options.version) > 0 ? `You switched back from ${result.version} to ${result.previous} on ${at}. Automatic checks do not offer ${result.version} again; Return to ${result.version} goes back to it.` : '';\n"),

    # Trusted shell command routing.
    (SHELL,
     "      case 'app-update-check': case 'app-update-checks': case 'app-update-restart': case 'app-update-rollback': {\n",
     "      case 'app-update-check': case 'app-update-checks': case 'app-update-restart': case 'app-update-rollback': case 'app-update-return': {\n"),
    (SHELL,
     "        else if (command.action === 'app-update-restart') await updater.restart();\n        else await updater.rollback();\n",
     "        else if (command.action === 'app-update-restart') await updater.restart();\n        else if (command.action === 'app-update-rollback') await updater.rollback();\n        else await updater.returnToNewer();\n"),

    # About panel.
    (HTML,
     '<button id="about-rollback" type="button" hidden>Use previous version</button></div>',
     '<button id="about-rollback" type="button" hidden>Use previous version</button><button id="about-return" type="button" hidden>Return</button></div>'),
    (UI,
     "  rollback.textContent = `Use previous version (${update?.previous ?? ''})`;\n",
     "  rollback.textContent = `Use previous version (${update?.previous ?? ''})`;\n"
     "  const back = element<HTMLButtonElement>('about-return');\n"
     "  back.hidden = !update?.returnTo || ready || update?.status === 'restarting';\n"
     "  back.disabled = busy;\n"
     "  back.textContent = `Return to ${update?.returnTo ?? ''}`;\n"),
    (UI,
     "element('about-rollback').addEventListener('click', () => { void command({ action: 'app-update-rollback' }); });\n",
     "element('about-rollback').addEventListener('click', () => { void command({ action: 'app-update-rollback' }); });\n"
     "element('about-return').addEventListener('click', () => { void command({ action: 'app-update-return' }); });\n"),

    # Unit: exact command shape.
    (UNIT,
     "for (const action of ['app-update-check', 'app-update-restart', 'app-update-rollback']) assert.deepEqual(parseCommand({ action }), { action });",
     "for (const action of ['app-update-check', 'app-update-restart', 'app-update-rollback', 'app-update-return']) assert.deepEqual(parseCommand({ action }), { action });"),

    # Native: real worker, real About panel.
    (NATIVE,
     "    const plain = new AppUpdater({ lookup: findInstallation(process.execPath, '0.1.0', false),",
     "    // BUG-114: an owner-chosen rollback from 0.1.1 (kept on disk) and a failed start, in a fresh window.\n"
     "    const writeResult = (outcome: string): void => fs.writeFileSync(path.join(install, 'update-result.json'),\n"
     "      JSON.stringify({ schema: 1, outcome, version: '0.1.1', previous: '0.1.0', at: new Date().toISOString(), detail: '' }));\n"
     "    writeResult('reverted');\n"
     "    const failed = new AppUpdater({ lookup, version: '0.1.0', electron: '1.0.0', publicKeyPem: key.pem, workerPath: '', onChange: () => undefined,\n"
     "      confirm: () => Promise.resolve(true), audible: () => false, privateWindows: () => 0, quit: () => assert.fail('never quits') });\n"
     "    assert.equal(failed.state.returnTo, '');\n"
     "    assert.match(failed.state.lastResult, /did not start/);\n"
     "    await assert.rejects(failed.returnToNewer(), /No version to return to/);\n"
     "    failed.dispose();\n"
     "    writeResult('rolled-back');\n"
     "    const backWindows: { windows?: BrowserWindows } = {};\n"
     "    const back = new AppUpdater({\n"
     "      lookup, version: '0.1.0', electron: process.versions.electron, publicKeyPem: key.pem,\n"
     "      workerPath: path.join(ROOT, 'out/src/main/update/share-worker.js'), onChange: () => backWindows.windows?.refreshNormal(),\n"
     "      confirm: (message, detail, action) => { confirms.push({ message, detail, action }); return Promise.resolve(answer); },\n"
     "      audible: () => false, privateWindows: () => 0, quit: () => { quits++; }, spawnHelper: (script, args) => { spawned.push({ helper: script, args }); },\n"
     "      firstCheckMs: 60 * 60 * 1000, intervalMs: 60 * 60 * 1000,\n"
     "    });\n"
     "    backWindows.windows = new BrowserWindows(ROOT, profile, startup.status, { appUpdater: back });\n"
     "    const backShell = await backWindows.windows.revealNormal();\n"
     "    try {\n"
     "      const backUi = backShell.ui.webContents;\n"
     "      const backText = (id: string): Promise<string> => evaluate(backUi, `document.getElementById(${JSON.stringify(id)}).textContent`);\n"
     "      const backShown = (id: string): Promise<boolean> => evaluate(backUi, `!document.getElementById(${JSON.stringify(id)}).hidden`);\n"
     "      const backClick = (id: string): Promise<void> => evaluate(backUi, `document.getElementById(${JSON.stringify(id)}).click()`);\n"
     "      assert.equal(back.state.returnTo, '0.1.1');\n"
     "      assert.match(back.state.lastResult, /Return to 0\\.1\\.1 goes back to it/);\n"
     "      await back.check();\n"
     "      assert.equal(back.state.status, 'current', 'an automatic or plain check never downloads the version the owner left');\n"
     "      assert.match(back.state.detail, /you switched back from\\. Automatic checks do not download it again; choose Return to 0\\.1\\.1/);\n"
     "      await backClick('about'); await wait(async () => await backShown('about-panel'));\n"
     "      await wait(async () => await backShown('about-return'));\n"
     "      assert.equal(await backText('about-return'), 'Return to 0.1.1');\n"
     "      answer = false; const asked = confirms.length;\n"
     "      await backClick('about-return'); await wait(() => confirms.length === asked + 1);\n"
     "      assert.equal(confirms[asked]!.message, 'Return to VOID HORIZON 0.1.1?');\n"
     "      assert.match(confirms[asked]!.detail, /verifies every kept file before anything changes/);\n"
     "      await delay(200); assert.equal(back.state.status, 'current'); assert.equal(back.state.returnTo, '0.1.1');\n"
     "      const kept = path.join(install, 'app-0.1.1', 'resources', 'new.txt');\n"
     "      fs.writeFileSync(kept, 'ABC'); answer = true;\n"
     "      await backClick('about-return'); await wait(() => back.state.status === 'failed');\n"
     "      assert.match(back.state.detail, /app-0\\.1\\.1 already exists but does not match the release/);\n"
     "      assert.equal(back.state.returnTo, '0.1.1', 'a refused return can be retried after repair');\n"
     "      fs.writeFileSync(kept, 'abc');\n"
     "      await backClick('about-return'); await wait(() => back.state.status === 'ready');\n"
     "      assert.equal(back.state.pending, '0.1.1'); assert.equal(back.state.returnTo, '');\n"
     "      await wait(async () => !await backShown('about-return') && await backText('about-restart') === 'Restart to update to 0.1.1');\n"
     "      const quitsBefore: number = quits; const spawnedBefore: number = spawned.length;\n"
     "      await backClick('about-restart'); await wait(() => quits === quitsBefore + 1);\n"
     "      back.willQuit();\n"
     "      assert.equal(spawned.length, spawnedBefore + 1);\n"
     "      assert.deepEqual(spawned.at(-1)!.args, ['-InstallRoot', install, '-Version', '0.1.1', '-Mode', 'update', '-ParentPid', String(process.pid)]);\n"
     "      pass('BUG-114: after an owner rollback, checks skip 0.1.1; Return asks, re-verifies the kept folder (refusing tampering) and restarts only on Restart');\n"
     "    } finally { back.dispose(); if (!backShell.window.isDestroyed()) backShell.window.destroy(); }\n"
     "\n"
     "    const plain = new AppUpdater({ lookup: findInstallation(process.execPath, '0.1.0', false),"),

    # Owner documentation.
    ('README.md',
     "previous version**. Updates are verified with your own release key before use and are\n",
     "previous version**. After you use a previous version, automatic checks never re-download\n"
     "the version you left; builds after 0.1.1 show **Return to X**, which re-verifies it first\n"
     "(BUG-114). Updates are verified with your own release key before use and are\n"),
    (UPDATES_DOC,
     "Rollback (owner, explicit): Updates panel → **Use previous version**, which runs the\n"
     "same helper towards the kept folder. Older builds already treat newer profile schema\n"
     "files as read-only, so a rollback cannot silently rewrite newer data.\n",
     "Rollback (owner, explicit): Updates panel → **Use previous version**, which runs the\n"
     "same helper towards the kept folder. Older builds already treat newer profile schema\n"
     "files as read-only, so a rollback cannot silently rewrite newer data.\n"
     "\n"
     "Return after a rollback (BUG-114, builds after 0.1.1): automatic checks never download a\n"
     "version you switched back from. About shows **Return to <version>**. After a confirmation\n"
     "it reads the share's signed release again and re-hashes every file of the kept folder\n"
     "(a mismatch is refused). Then **Restart** switches as for any update. A version that\n"
     "*failed to start* is never offered again. Copies at 0.1.1 or older lack the button; to\n"
     "return there without a newer release, close VOID HORIZON and rerun the authenticated\n"
     "bootstrap installer (it verifies the kept folder against the signed release and only\n"
     "re-points `current`).\n"),
]

apply('BUG-114_return_after_rollback', hunks)
