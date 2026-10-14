"""Reproduce the owner's EPERM destination refusal with a native TEMP-file lock."""
import sys
from patchlib import ROOT, apply

current = (ROOT / 'test/save-as/run.ts').read_text(encoding='utf-8')
if current.count('const lockedTarget =') == 1 and 'import { holdFixtureFile }' in current and 'BUG-064: native locked replacement preserves both files' in current:
    print('BUG-064 native overwrite regression: 0 changes, regression already present')
    sys.exit(0)

apply('BUG-064 native overwrite regression', [
    ('test/save-as/run.ts', "import { FixtureServer } from '../fixtures/server';", "import { FixtureServer } from '../fixtures/server';\nimport { holdFixtureFile } from '../fixtures/file-lock';"),
    ('test/save-as/run.ts', "    stage = 'BUG-048 sanitized collision';", '''    stage = 'BUG-064 locked replacement';
    const lockedTarget = path.join(CHOSEN, 'locked.txt');
    fs.writeFileSync(lockedTarget, 'existing fixture must survive');
    let releaseLock = await holdFixtureFile(lockedTarget);
    try {
      answers.push(save(lockedTarget));
      const locked = await finished(browser, (await start(browser, `${origin}/file?name=locked.txt&t=locked`)).id);
      assert.equal(locked.status, 'save-failed', 'a failed selected destination must not report completed in Downloads');
      assert.equal(fs.readFileSync(lockedTarget, 'utf8'), 'existing fixture must survive');
      assert.equal(fs.readFileSync(locked.path, 'utf8'), TEXT);
      assert.match(zoneOf(locked.path), /ZoneId=3/);
      assert.match(locked.detail, /Save again/);
      await wait(async () => evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]')?.hidden === false`));
      const requestCount = requests.length;
      await releaseLock(); releaseLock = async () => undefined;
      answers.push(CANCEL);
      await evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]').click()`);
      await wait(() => calls.length > 0 && !record(browser, locked.id).choosing && answers.length === 0);
      assert.equal(record(browser, locked.id).status, 'save-failed'); assert.equal(fs.readFileSync(locked.path, 'utf8'), TEXT);
      answers.push(save(lockedTarget));
      await evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]').click()`);
      await wait(() => record(browser, locked.id).status === 'completed' && !record(browser, locked.id).choosing);
      assert.equal(record(browser, locked.id).path, lockedTarget);
      assert.equal(fs.readFileSync(lockedTarget, 'utf8'), TEXT); assert.match(zoneOf(lockedTarget), /ZoneId=3/);
      assert.equal(requests.length, requestCount, 'Save again must not request the download again');
      pass('BUG-064: native locked replacement preserves both files, shows Save failed, and Save again replaces after unlock without another request');
    } finally { await releaseLock(); }

    stage = 'BUG-048 sanitized collision';'''),
])
