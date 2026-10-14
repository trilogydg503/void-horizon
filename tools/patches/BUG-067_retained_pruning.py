"""Regress retained Save again ownership at the bounded download-record limit."""
from patchlib import apply

apply('BUG-067 retained dialog pruning regression', [
    ('test/save-as/run.ts', '    } finally { await unlockSwap(); }\n  } catch (error: unknown) {', '''    } finally { await unlockSwap(); }

    stage = 'BUG-067 retained dialog at record limit';
    const bounded = new BrowserShell(ROOT, profile, status); bounded.window.hide();
    const boundedTarget = path.join(CHOSEN, 'bounded-locked.txt');
    fs.writeFileSync(boundedTarget, 'existing bounded fixture');
    const unlockBounded = await holdFixtureFile(boundedTarget);
    const boundedGate = deferred();
    try {
      await bounded.open(`${origin}/page`);
      await command(bounded, { action: 'downloads-panel', open: true });
      profile.downloads.setAskWhereToSave(true);
      answers.push(save(boundedTarget));
      const retained = await finished(bounded, (await start(bounded, `${origin}/file?name=bounded-locked.txt&t=bounded-retained`)).id);
      assert.equal(retained.status, 'save-failed');
      profile.downloads.setAskWhereToSave(false);
      // Actual Chromium downloads fill the owning window's bounded record history.
      for (let index = 0; index < 99; index++) {
        const item = await finished(bounded, (await start(bounded, `${origin}/file?name=bounded.txt&t=bounded-${index}`)).id);
        assert.equal(item.status, 'completed');
      }
      assert.equal(bounded.state().downloads.length, 100);
      answers.push(boundedGate);
      await command(bounded, { action: 'download-save-again', id: retained.id });
      await wait(() => record(bounded, retained.id).choosing && open === 1);
      const previousId = bounded.state().downloads.at(-1)!.id;
      bounded.tabs.active!.contents.downloadURL(`${origin}/file?name=bounded-new.txt&t=bounded-new`);
      await wait(() => bounded.state().downloads.at(-1)!.id > previousId && bounded.state().downloads.at(-1)!.status === 'completed');
      assert.ok(record(bounded, retained.id), 'pruning must keep the row owning the open Save again dialog');
      assert.equal(bounded.state().downloads.length, 100);
      await unlockBounded();
      boundedGate.release(save(boundedTarget));
      await wait(() => record(bounded, retained.id).status === 'completed' && !record(bounded, retained.id).choosing);
      assert.equal(fs.readFileSync(boundedTarget, 'utf8'), TEXT);
      assert.equal(fs.existsSync(retained.path), false);
      assert.match(zoneOf(boundedTarget), /ZoneId=3/);
      assert.equal(requests.filter((request) => request.includes('t=bounded-retained')).length, 1);
      pass('BUG-067: bounded history keeps an open retained Save again row while pruning idle records; the answer saves the original transfer');
    } finally {
      bounded.window.destroy(); boundedGate.release(CANCEL); await unlockBounded();
    }
  } catch (error: unknown) {'''),
])
