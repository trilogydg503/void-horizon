"""BUG-038/BUG-039 regressions, added before the fixes so they fail first.

BUG-038: the new-tab Shield notice must name each list's real origin and must not
offer list controls in windows that have none (private windows).
BUG-039: a refused trusted-UI command must re-render the actual state instead of
leaving the unapplied choice selected.
"""
from patchlib import apply

apply('BUG-038/039 regressions', [
('test/updates/run.ts', """    assert.match(await text(shell, 'panel-lists'), /EasyList 2099-12-31 23:59 UTC \\(downloaded\\)/);
""", """    assert.match(await text(shell, 'panel-lists'), /EasyList 2099-12-31 23:59 UTC \\(downloaded\\)/);
    // BUG-038: the new-tab notice names each list's real origin, never "bundled" after an update.
    assert.match(await text(shell, 'shield-notice'), /EasyList 2099-12-31 \\(downloaded\\)/);
    assert.doesNotMatch(await text(shell, 'shield-notice'), /bundled EasyList/);
"""),
('test/private/run.ts', """    assert.equal(await evaluate(first.ui.webContents, "document.getElementById('private-note').textContent.includes('Saved downloads remain')"), true);
""", """    assert.equal(await evaluate(first.ui.webContents, "document.getElementById('private-note').textContent.includes('Saved downloads remain')"), true);
    // BUG-038: private windows have no list controls, so their notice never offers them.
    assert.doesNotMatch(await evaluate<string>(first.ui.webContents, "document.getElementById('shield-notice').textContent"), /Check lists manually|automatic daily checks/);
"""),
('test/permissions/run.ts', """    pass('renderer crash produces empty permission context without publication errors; owned navigation recovers existing scoped choices');
  } finally {""", """    pass('renderer crash produces empty permission context without publication errors; owned navigation recovers existing scoped choices');

    stage = 'BUG-039 refused choice';
    const fullDir = path.join(DATA, 'full'); fs.mkdirSync(fullDir, { recursive: true });
    fs.writeFileSync(path.join(fullDir, 'permissions.json'), JSON.stringify({ schema: 1, grants: Array.from({ length: 500 }, (_, i) => ({ top: `https://full-${i}.example`, origin: `https://full-${i}.example`, kind: 'camera' })) }));
    const fullProfile = createNormalProfile(shield, 'persist:permissions-full', fullDir); const full = new BrowserShell(ROOT, fullProfile, status); otherShells.push(full);
    await full.open(top + '/frame'); await wait(() => full.state().permissions.origins.includes(top));
    await full.command({ action: 'shield-panel', open: true });
    await wait(() => evaluate<boolean>(full.ui.webContents, "!!document.getElementById('permission-camera') && !document.getElementById('permission-camera').disabled"));
    await evaluate(full.ui.webContents, "(()=>{document.getElementById('site-permissions').open=true;const s=document.getElementById('permission-camera');s.value='allow';s.dispatchEvent(new Event('change'))})()");
    await wait(async () => await evaluate<string>(full.ui.webContents, "document.getElementById('message').textContent") === 'Browser command failed.');
    assert.equal(fullProfile.permissions.state().grants.length, 500);
    assert.equal(fullProfile.permissions.state().grants.some((g) => g.top === top), false);
    assert.equal(await evaluate<string>(full.ui.webContents, "document.getElementById('permission-camera').value"), 'block');
    pass('BUG-039: a refused choice re-renders the actual Block state and keeps the failure message');
  } finally {"""),
])
