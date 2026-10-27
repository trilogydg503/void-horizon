"""BUG-116: right after an update or a rollback, About offered a previous version the restart
helper had just removed, lacked the helper's result line, and (after a rollback) showed no
Return and did not skip the version just left.

The helper writes update-result.json and removes old folders only after the new process
reports its start (markStarted), but AppUpdater read both once, in its constructor. Now:
- after an update the kept previous version is the helper's reported `previous` (the folder
  it keeps), not whatever folders still exist while it removes the others;
- start() notices a waiting helper (it deletes the start marker first) and re-reads once the
  helper's result is newer than this start;
- check(), Return and Use previous version re-read first, and Use previous version re-reads
  after its question and never quits for a version that is gone.

Run: python "tools\\patches\\BUG-116_reread_after_helper.py"  (idempotent)
"""
from patchlib import apply

CONFIG = 'src/main/update/install-config.ts'
UPDATER = 'src/main/update/app-updater.ts'
APP_TEST = 'test/app-update/run.ts'
UNIT_TEST = 'test/unit/update-install-config.test.ts'

CONFIG_OLD = (
    '/** The owner\'s automatic-check choice; the share path is never changed by the app. */\n'
)
CONFIG_NEW = (
    '/**\n'
    ' * BUG-116: the version Use previous version switches to. After an update to `version` the\n'
    ' * helper keeps only the folder it reports as `previous` and removes the others, possibly while\n'
    ' * this version already runs. Otherwise the highest kept folder below `version`.\n'
    ' */\n'
    'export function keptPrevious(root: string, version: string, result: HelperResult | undefined): string {\n'
    '  if (result?.outcome !== \'updated\' || result.version !== version) return previousVersion(root, version);\n'
    '  const kept = result.previous !== \'\' && compareVersions(result.previous, version) < 0 && fs.existsSync(path.join(root, `app-${result.previous}`, \'VOID HORIZON.exe\'));\n'
    '  return kept ? result.previous : \'\';\n'
    '}\n'
    '\n'
    + CONFIG_OLD
)

IMPORT_OLD = "import { markStarted, readResult, saveChecks, type HelperResult, type InstallLookup, type Installation } from './install-config';\n"
IMPORT_NEW = "import { keptPrevious, markStarted, readResult, saveChecks, STARTED_FILE, type HelperResult, type InstallLookup, type Installation } from './install-config';\n"

CONST_OLD = 'const QUIT_CANCEL_MS = 30_000;\n'
CONST_NEW = (
    'const QUIT_CANCEL_MS = 30_000;\n'
    '// BUG-116: how often and how long a version started by the restart helper looks for its result.\n'
    'const HELPER_POLL_MS = 500;\n'
    'const HELPER_RESULT_MS = 90_000;\n'
)

FIELDS_OLD = (
    '  private readonly skip: string;\n'
    '  private readonly returnable: string;\n'
    '  private disposed = false;\n'
)
FIELDS_NEW = (
    '  private skip = \'\';\n'
    '  private returnable = \'\';\n'
    '  private helperTimer: NodeJS.Timeout | undefined;\n'
    '  private disposed = false;\n'
)

CTOR_OLD = (
    '    this.installation = options.lookup.installed ? options.lookup.installation : undefined;\n'
    '    const result = this.installation ? readResult(this.installation.root) : undefined;\n'
    '    // A version that failed to start or that the owner rolled back from is not offered again.\n'
    '    this.skip = result && (result.outcome === \'reverted\' || result.outcome === \'rolled-back\') && compareVersions(result.version, options.version) > 0 ? result.version : \'\';\n'
    '    // BUG-114: only an owner-chosen rollback can be undone, and only by an explicit Return.\n'
    '    this.returnable = result?.outcome === \'rolled-back\' && this.skip === result.version ? result.version : \'\';\n'
    '    const base: AppUpdateState = {\n'
    '      version: options.version, electron: options.electron, installed: this.installation !== undefined, share: this.installation?.share ?? \'\',\n'
    '      checks: this.installation?.checks ?? false, status: \'idle\', detail: \'\', pending: \'\', progress: 0, checkedAt: \'\', nextCheckAt: \'\',\n'
    '      previous: this.installation?.previous ?? \'\', returnTo: this.returnable, lastResult: this.installation && result ? this.describe(result) : \'\',\n'
    '    };\n'
)
CTOR_NEW = (
    '    this.installation = options.lookup.installed ? options.lookup.installation : undefined;\n'
    '    const base: AppUpdateState = {\n'
    '      version: options.version, electron: options.electron, installed: this.installation !== undefined, share: this.installation?.share ?? \'\',\n'
    '      checks: this.installation?.checks ?? false, status: \'idle\', detail: \'\', pending: \'\', progress: 0, checkedAt: \'\', nextCheckAt: \'\',\n'
    '      ...this.reread(),\n'
    '    };\n'
)

START_OLD = (
    '    if (!this.installation) return;\n'
    '    try { markStarted(this.installation, process.pid); } catch { /* The helper then reverts; it reports why. */ }\n'
    '    this.schedule(this.options.firstCheckMs ?? FIRST_CHECK_MS);\n'
    '  }\n'
    '\n'
    '  async check(): Promise<void> { await this.checkFor(this.skip); }\n'
)
START_NEW = (
    '    if (!this.installation) return;\n'
    '    // A restart helper deletes the start marker before it starts a version, then waits for it.\n'
    '    const helperWaits = !fs.existsSync(path.join(this.installation.root, STARTED_FILE));\n'
    '    const since = Date.now();\n'
    '    try { markStarted(this.installation, process.pid); } catch { /* The helper then reverts; it reports why. */ }\n'
    '    if (helperWaits) this.awaitHelper(since, since + HELPER_RESULT_MS);\n'
    '    this.schedule(this.options.firstCheckMs ?? FIRST_CHECK_MS);\n'
    '  }\n'
    '\n'
    '  async check(): Promise<void> {\n'
    '    this.refresh();\n'
    '    await this.checkFor(this.skip);\n'
    '  }\n'
)

RETURN_OLD = (
    '  async returnToNewer(): Promise<void> {\n'
    '    const version = this.current.returnTo;\n'
)
RETURN_NEW = (
    '  async returnToNewer(): Promise<void> {\n'
    '    this.refresh();\n'
    '    const version = this.current.returnTo;\n'
)

ROLLBACK_OLD = (
    '  async rollback(): Promise<void> {\n'
    '    const installation = this.installation;\n'
)
ROLLBACK_NEW = (
    '  async rollback(): Promise<void> {\n'
    '    this.refresh();\n'
    '    const installation = this.installation;\n'
)

ROLLBACK_BEGIN_OLD = (
    '    if (!await this.options.confirm(`Switch back to VOID HORIZON ${previous}?`, detail, \'Switch back\')) return;\n'
    '    this.begin({ helper, target: previous, mode: \'rollback\' }, `Restarting into VOID HORIZON ${previous}…`);\n'
)
ROLLBACK_BEGIN_NEW = (
    '    if (!await this.options.confirm(`Switch back to VOID HORIZON ${previous}?`, detail, \'Switch back\')) return;\n'
    '    // BUG-116: never quit for a version that is gone; the helper would refuse and not restart.\n'
    '    this.refresh();\n'
    '    if (this.current.previous !== previous) {\n'
    '      this.set({ detail: `Version ${previous} is no longer kept on this PC, so nothing changed.${this.current.previous ? ` Use previous version now offers ${this.current.previous}.` : \'\'}` });\n'
    '      return;\n'
    '    }\n'
    '    this.begin({ helper, target: previous, mode: \'rollback\' }, `Restarting into VOID HORIZON ${previous}…`);\n'
)

DISPOSE_OLD = '    this.disposed = true; this.clearSchedule(); clearTimeout(this.cancelTimer);\n'
DISPOSE_NEW = '    this.disposed = true; this.clearSchedule(); clearTimeout(this.cancelTimer); clearTimeout(this.helperTimer);\n'

READY_OLD = '  private ready(): boolean { return this.installation !== undefined && this.options.publicKeyPem !== null && !this.disposed; }\n'
READY_NEW = (
    '  /**\n'
    '   * What the restart helper last reported and kept. BUG-116: the helper writes its result and\n'
    '   * removes old folders only after this version reports its start, so this is read again then.\n'
    '   */\n'
    '  private reread(): Pick<AppUpdateState, \'previous\' | \'returnTo\' | \'lastResult\'> {\n'
    '    const installation = this.installation;\n'
    '    if (!installation) return { previous: \'\', returnTo: \'\', lastResult: \'\' };\n'
    '    const result = readResult(installation.root);\n'
    '    // A version that failed to start or that the owner rolled back from is not offered again.\n'
    '    this.skip = result && (result.outcome === \'reverted\' || result.outcome === \'rolled-back\') && compareVersions(result.version, this.options.version) > 0 ? result.version : \'\';\n'
    '    // BUG-114: only an owner-chosen rollback can be undone, and only by an explicit Return.\n'
    '    this.returnable = result?.outcome === \'rolled-back\' && this.skip === result.version ? result.version : \'\';\n'
    '    const previous = keptPrevious(installation.root, this.options.version, result);\n'
    '    this.installation = { ...installation, previous };\n'
    '    return { previous, returnTo: this.returnable, lastResult: result ? this.describe(result) : \'\' };\n'
    '  }\n'
    '  private refresh(): void {\n'
    '    if (!this.installation) return;\n'
    '    const { returnTo, ...kept } = this.reread();\n'
    '    // A Return already under way (or its ready download) keeps the state it set.\n'
    '    this.set([\'checking\', \'downloading\', \'ready\', \'restarting\'].includes(this.current.status) ? kept : { ...kept, returnTo });\n'
    '  }\n'
    '  /** BUG-116: re-read once the waiting helper reported on this start (or when it never does). */\n'
    '  private awaitHelper(since: number, deadline: number): void {\n'
    '    this.helperTimer = setTimeout(() => {\n'
    '      this.helperTimer = undefined;\n'
    '      if (this.disposed || !this.installation) return;\n'
    '      const result = readResult(this.installation.root);\n'
    '      if (result && Date.parse(result.at) >= since || Date.now() >= deadline) this.refresh();\n'
    '      else this.awaitHelper(since, deadline);\n'
    '    }, HELPER_POLL_MS);\n'
    '  }\n'
    '\n'
    + READY_OLD
)

STAGE_ANCHOR = "    const plain = new AppUpdater({ lookup: findInstallation(process.execPath, '0.1.0', false),"
STAGE_NEW = (
    "    // BUG-116: the helper writes its result and removes old folders only after the version it\n"
    "    // started reported its start, so that version must read both again.\n"
    "    const helperResult = (root: string, outcome: string, version: string, previous: string): void => fs.writeFileSync(path.join(root, 'update-result.json'),\n"
    "      JSON.stringify({ schema: 1, outcome, version, previous, at: new Date().toISOString(), detail: '' }));\n"
    "    const fakeInstall = (name: string, versions: readonly string[]): ReturnType<typeof findInstallation> => {\n"
    "      const root = path.join(DATA, name);\n"
    "      for (const version of versions) {\n"
    "        fs.mkdirSync(path.join(root, `app-${version}`, 'resources'), { recursive: true });\n"
    "        fs.writeFileSync(path.join(root, `app-${version}`, 'VOID HORIZON.exe'), version);\n"
    "        fs.writeFileSync(path.join(root, `app-${version}`, 'resources', 'update-helper.ps1'), '# test');\n"
    "      }\n"
    "      fs.symlinkSync(path.join(root, 'app-0.1.2'), path.join(root, 'current'), 'junction');\n"
    "      fs.writeFileSync(path.join(root, 'install.json'), JSON.stringify({ schema: 1, share, checks: false }));\n"
    "      return findInstallation(path.join(root, 'current', 'VOID HORIZON.exe'), '0.1.2', true);\n"
    "    };\n"
    "    let freshQuits = 0; let vanish = '';\n"
    "    const freshUpdater = (lookup: ReturnType<typeof findInstallation>): AppUpdater => new AppUpdater({\n"
    "      lookup, version: '0.1.2', electron: '1.0.0', publicKeyPem: key.pem, workerPath: '', onChange: () => undefined,\n"
    "      confirm: () => { if (vanish) fs.rmSync(vanish, { recursive: true, force: true }); return Promise.resolve(true); },\n"
    "      audible: () => false, privateWindows: () => 0, quit: () => { freshQuits++; }, spawnHelper: () => assert.fail('no helper'),\n"
    "    });\n"
    "    // The owner's PC on October 27: 0.1.0 active after a rollback from 0.1.1, then updated to 0.1.2.\n"
    "    const updatedRoot = path.join(DATA, 'install-116-update');\n"
    "    const updatedLookup = fakeInstall('install-116-update', ['0.1.0', '0.1.1', '0.1.2']);\n"
    "    helperResult(updatedRoot, 'rolled-back', '0.1.1', '0.1.0');\n"
    "    const afterUpdate = freshUpdater(updatedLookup);\n"
    "    try {\n"
    "      assert.equal(afterUpdate.state.previous, '0.1.1', 'before the helper reports, only the folders on disk are known');\n"
    "      afterUpdate.start();\n"
    "      helperResult(updatedRoot, 'updated', '0.1.2', '0.1.0');\n"
    "      await wait(() => afterUpdate.state.previous === '0.1.0', 5000);\n"
    "      assert.ok(fs.existsSync(path.join(updatedRoot, 'app-0.1.1')), 'the kept version is known before the helper finishes removing the others');\n"
    "      assert.match(afterUpdate.state.lastResult, /^Updated to 0\\.1\\.2 on .+\\. 0\\.1\\.0 is kept for Use previous version\\.$/);\n"
    "      fs.rmSync(path.join(updatedRoot, 'app-0.1.1'), { recursive: true });\n"
    "      vanish = path.join(updatedRoot, 'app-0.1.0');\n"
    "      await afterUpdate.rollback();\n"
    "      assert.equal(freshQuits, 0, 'a version that vanished during the question never closes the browser');\n"
    "      assert.equal(afterUpdate.state.detail, 'Version 0.1.0 is no longer kept on this PC, so nothing changed.');\n"
    "      assert.equal(afterUpdate.state.previous, '');\n"
    "      await assert.rejects(afterUpdate.rollback(), /No previous version is available/);\n"
    "    } finally { afterUpdate.dispose(); }\n"
    "    // A rollback 0.1.3 -> 0.1.2: the started 0.1.2 first sees the update result, then the rollback.\n"
    "    const rolledRoot = path.join(DATA, 'install-116-rollback');\n"
    "    const rolledLookup = fakeInstall('install-116-rollback', ['0.1.2', '0.1.3']);\n"
    "    helperResult(rolledRoot, 'updated', '0.1.3', '0.1.2');\n"
    "    const afterRollback = freshUpdater(rolledLookup);\n"
    "    try {\n"
    "      assert.equal(afterRollback.state.returnTo, '');\n"
    "      afterRollback.start();\n"
    "      helperResult(rolledRoot, 'rolled-back', '0.1.3', '0.1.2');\n"
    "      await wait(() => afterRollback.state.returnTo === '0.1.3', 5000);\n"
    "      assert.match(afterRollback.state.lastResult, /^You switched back from 0\\.1\\.3 to 0\\.1\\.2 on .+Return to 0\\.1\\.3 goes back to it\\.$/);\n"
    "      assert.equal(afterRollback.state.previous, '');\n"
    "    } finally { afterRollback.dispose(); }\n"
    "    pass('BUG-116: once the waiting helper reports, About shows the kept previous version, the update line and Return; a vanished version never closes the browser');\n"
    "\n"
    + STAGE_ANCHOR
)

UNIT_IMPORT_OLD = "import { findInstallation, markStarted, previousVersion, readResult, saveChecks, RESULT_FILE, STARTED_FILE } from '../../src/main/update/install-config';\n"
UNIT_IMPORT_NEW = "import { findInstallation, keptPrevious, markStarted, previousVersion, readResult, saveChecks, RESULT_FILE, STARTED_FILE, type HelperResult } from '../../src/main/update/install-config';\n"

UNIT_ANCHOR = "test('saving the checks choice keeps the share; markers and helper results are validated', () => {\n"
UNIT_NEW = (
    "test('BUG-116: after an update the kept previous version is the one the helper reports, not every folder still on disk', () => {\n"
    "  const { root, cleanup } = layout();\n"
    "  try {\n"
    "    const result = (outcome: HelperResult['outcome'], version: string, previous: string): HelperResult => ({ outcome, version, previous, at: new Date().toISOString(), detail: '' });\n"
    "    assert.equal(keptPrevious(root, '0.1.1', result('updated', '0.1.1', '0.0.9')), '0.0.9', 'app-0.1.0 is being removed');\n"
    "    assert.equal(keptPrevious(root, '0.1.1', undefined), '0.1.0');\n"
    "    assert.equal(keptPrevious(root, '0.1.1', result('updated', '0.1.0', '0.0.9')), '0.1.0', 'an older update result says nothing about this version');\n"
    "    assert.equal(keptPrevious(root, '0.1.1', result('rolled-back', '0.1.2', '0.1.1')), '0.1.0');\n"
    "    assert.equal(keptPrevious(root, '0.1.1', result('updated', '0.1.1', '')), '');\n"
    "    assert.equal(keptPrevious(root, '0.1.1', result('updated', '0.1.1', '0.1.1')), '', 'never the running version');\n"
    "    fs.rmSync(path.join(root, 'app-0.0.9'), { recursive: true });\n"
    "    assert.equal(keptPrevious(root, '0.1.1', result('updated', '0.1.1', '0.0.9')), '', 'a reported folder that is gone is not offered');\n"
    "  } finally { cleanup(); }\n"
    "});\n"
    "\n"
    + UNIT_ANCHOR
)

DOC_OLD = (
    'Rollback (owner, explicit): Updates panel → **Use previous version**, which runs the\n'
    'same helper towards the kept folder. Older builds already treat newer profile schema\n'
    'files as read-only, so a rollback cannot silently rewrite newer data.\n'
)
DOC_NEW = (
    DOC_OLD
    + '\n'
    'The helper writes its result and removes old folders only after the started version reports\n'
    'its start. From 0.1.3 the started version reads both again once the helper has reported\n'
    '(and before Check now, Return and Use previous version), and Use previous version re-checks\n'
    'the folder after its question, so it never closes the browser for a removed version\n'
    '(BUG-116). In 0.1.2 and older, About shows the pre-update state until the next launch.\n'
)

apply('BUG-116_reread_after_helper', [
    (CONFIG, CONFIG_OLD, CONFIG_NEW),
    (UPDATER, IMPORT_OLD, IMPORT_NEW),
    (UPDATER, CONST_OLD, CONST_NEW),
    (UPDATER, FIELDS_OLD, FIELDS_NEW),
    (UPDATER, CTOR_OLD, CTOR_NEW),
    (UPDATER, START_OLD, START_NEW),
    (UPDATER, RETURN_OLD, RETURN_NEW),
    (UPDATER, ROLLBACK_OLD, ROLLBACK_NEW),
    (UPDATER, ROLLBACK_BEGIN_OLD, ROLLBACK_BEGIN_NEW),
    (UPDATER, DISPOSE_OLD, DISPOSE_NEW),
    (UPDATER, READY_OLD, READY_NEW),
    (APP_TEST, STAGE_ANCHOR, STAGE_NEW),
    (UNIT_TEST, UNIT_IMPORT_OLD, UNIT_IMPORT_NEW),
    (UNIT_TEST, UNIT_ANCHOR, UNIT_NEW),
    ('docs/UPDATES.md', DOC_OLD, DOC_NEW),
])
