"""BUG-040 regression, added before the fix so it fails first.

An embedded-origin Allow must be visible as plain text and revocable by keyboard from a
page that no longer embeds it. A later real request then denies; other choices stay.
"""
from patchlib import apply

apply('BUG-040 regression', [
('test/permissions/run.ts', """    pass('BUG-039: a refused choice re-renders the actual Block state and keeps the failure message');
  } finally {""", """    pass('BUG-039: a refused choice re-renders the actual Block state and keeps the failure message');

    stage = 'BUG-040 off-page revoke';
    const embedded = (): Electron.WebFrameMain => tab.contents.mainFrame.frames.find((f) => f.origin === embed)!;
    await shell.tabs.navigate(tab, url); await wait(() => shell.state().permissions.origins.includes(embed));
    await set('camera', true, embed);
    assert.equal(await embedded().executeJavaScript('media(false, true)', true), 'video'); await embedded().executeJavaScript('stopMedia()');
    await shell.tabs.navigate(tab, fixture.origin('site') + '/basic.html?t=bug040');
    await wait(() => !shell.state().permissions.origins.includes(embed));
    await command({ action: 'shield-panel', open: true });
    await evaluate(shell.ui.webContents, "document.getElementById('site-permissions').open = true");
    const row = `[...document.querySelectorAll('#permission-grants li')].find((li) => li.firstElementChild.textContent === ${JSON.stringify(`${embed} embedded on ${top} · Camera`)})`;
    await wait(() => evaluate<boolean>(shell.ui.webContents, `!!${row}`));
    assert.equal(await evaluate<number>(shell.ui.webContents, `${row}.firstElementChild.children.length`), 0, 'origins render as text');
    assert.equal(await evaluate<string>(shell.ui.webContents, `${row}.querySelector('button').getAttribute('aria-label')`), `Block Camera for ${embed} on ${top}`);
    await evaluate(shell.ui.webContents, `${row}.querySelector('button').focus()`); shell.ui.webContents.focus();
    shell.ui.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Return' }); shell.ui.webContents.sendInputEvent({ type: 'char', keyCode: '\\r' }); shell.ui.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Return' });
    await wait(() => !shell.state().permissions.grants.some((g) => g.origin === embed && g.kind === 'camera'));
    assert.ok(shell.state().permissions.grants.some((g) => g.top === top && g.origin === top && g.kind === 'camera'), 'other choices stay');
    assert.equal(PermissionStore.open(DATA).entries.some((g) => g.origin === embed), false);
    await wait(() => evaluate<boolean>(shell.ui.webContents, "document.getElementById('shield-panel').contains(document.activeElement) && document.activeElement !== document.body"));
    // Raw payloads: the trusted bridge must refuse whatever its parser and owner checks refuse.
    const revoke = (payload: Record<string, unknown>): Promise<unknown> => evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify({ action: 'permission-revoke', ...payload })})`);
    await assert.rejects(revoke({ top, origin: embed, kind: 'camera' }), 'no such choice');
    await assert.rejects(revoke({ top, origin: top, kind: 'camera', id: tab.id }), 'extra field');
    await assert.rejects(revoke({ top: 'javascript:alert(1)', origin: top, kind: 'camera' }), 'non-origin');
    await command({ action: 'shield-panel', open: false });
    await assert.rejects(revoke({ top, origin: top, kind: 'camera' }), 'panel closed');
    assert.ok(shell.state().permissions.grants.some((g) => g.top === top && g.origin === top && g.kind === 'camera'));
    await shell.tabs.navigate(tab, url); await wait(() => shell.state().permissions.origins.includes(embed));
    assert.equal(await embedded().executeJavaScript('media(false, true)', true), 'NotAllowedError');
    pass('BUG-040: saved Allows list as text; keyboard Block revokes an off-page embedded choice, later real requests deny and other choices stay');
  } finally {"""),
('test/permissions/run.ts', """    assert.equal(await evaluate<string>(shell.ui.webContents, `${row}.querySelector('button').getAttribute('aria-label')`), `Block Camera for ${embed} on ${top}`);
""", """    assert.equal(await evaluate<string>(shell.ui.webContents, `${row}.querySelector('button').getAttribute('aria-label')`), `Block Camera for ${embed} on ${top}`);
    await evaluate(shell.ui.webContents, `${row}.scrollIntoView({block:'center'})`); await delay(180);
    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/permissions-grants.png'));
"""),
])
