"""Reopen the expected panel after media view creation; test retained-file substitution."""
import sys
from patchlib import ROOT, apply

current = (ROOT / 'test/save-as/run.ts').read_text(encoding='utf-8')
if current.count('const swapTarget =') == 1 and "await command(browser, { action: 'downloads-panel', open: true });\n    const lockedTarget" in current:
    print('BUG-064 final regressions: 0 changes, identity and panel regressions present')
    sys.exit(0)

apply('BUG-064 final regressions', [
    ('test/save-as/run.ts', '''    const retryMedia = await evaluate<{ marker: number; time: number }>(retryAudio.contents, "({marker: window.__retrySaveMarker, time: document.querySelector('audio').currentTime})");
    const lockedTarget''', '''    const retryMedia = await evaluate<{ marker: number; time: number }>(retryAudio.contents, "({marker: window.__retrySaveMarker, time: document.querySelector('audio').currentTime})");
    await command(browser, { action: 'downloads-panel', open: true });
    const lockedTarget'''),
    ('test/save-as/run.ts', '''    } finally { await unlockPrivate(); if (!savePrivate.window.isDestroyed()) savePrivate.window.destroy(); }
  } catch (error: unknown) {''', '''    } finally { await unlockPrivate(); if (!savePrivate.window.isDestroyed()) savePrivate.window.destroy(); }

    stage = 'BUG-064 retained-file substitution';
    const swapTarget = path.join(CHOSEN, 'substitution.txt'); fs.writeFileSync(swapTarget, 'existing destination');
    const unlockSwap = await holdFixtureFile(swapTarget);
    try {
      await command(browser, { action: 'downloads-panel', open: true });
      await command(browser, { action: 'download-ask', enabled: true });
      answers.push(save(swapTarget));
      const swap = await finished(browser, (await start(browser, `${origin}/file?name=substitution.txt&t=substitution`)).id);
      assert.equal(swap.status, 'save-failed');
      const gate = deferred(); answers.push(gate);
      await command(browser, { action: 'download-save-again', id: swap.id });
      await wait(() => record(browser, swap.id).choosing);
      const moved = path.join(CHOSEN, 'moved-retained-fixture.txt');
      fs.renameSync(swap.path, moved); fs.writeFileSync(swap.path, 'different fixture must not move');
      gate.release(save(path.join(CHOSEN, 'substituted-save.txt')));
      await wait(() => !record(browser, swap.id).choosing);
      assert.equal(record(browser, swap.id).status, 'interrupted');
      assert.equal(fs.existsSync(path.join(CHOSEN, 'substituted-save.txt')), false);
      assert.equal(fs.readFileSync(swap.path, 'utf8'), 'different fixture must not move');
      assert.equal(fs.readFileSync(moved, 'utf8'), TEXT);
      assert.equal(fs.readFileSync(swapTarget, 'utf8'), 'existing destination');
      pass('BUG-064: a file substituted during Save again is never adopted, moved or saved; destination and original retained bytes survive');
    } finally { await unlockSwap(); }
  } catch (error: unknown) {'''),
])
