"""Exercise native new-tab selection and keep the packaged expected count honest."""
from patchlib import ROOT, apply

check = """    await browser.command({ action: 'new-tab' });
    const ui = browser.ui.webContents;
    await focus(ui, ui.mainFrame, 'document.activeElement.blur();document.body.tabIndex=-1;document.body.focus()');
    await key(ui, 'A', ['control']);
    const selected = await js<string>(ui, 'String(getSelection())');
    assert.match(selected, /Room to explore/);
    assert.doesNotMatch(selected, /VOID HORIZON|New tab|Find \\/ Zoom|Downloads|about:blank/);
    await menu(ui); await click('Copy'); assert.equal(clipboard, selected);
    await focus(ui, ui.mainFrame, "document.getElementById('address').value='Editable address Ω';document.getElementById('address').focus()");
    await js(ui, "document.getElementById('address').dispatchEvent(new Event('input',{bubbles:true}))");
    await key(ui, 'A', ['control']); await key(ui, 'C', ['control']); assert.equal(clipboard, 'Editable address Ω');
    await key(ui, 'X', ['control']); assert.equal(await js(ui, "document.getElementById('address').value"), '');
    await key(ui, 'V', ['control']); assert.equal(await js(ui, "document.getElementById('address').value"), 'Editable address Ω');
    pass('new-tab Select all excludes browser control labels while welcome text and address editing remain copyable');

"""
focus = '    await focus(ui, ui.mainFrame, "document.getElementById(\'address\').value=\'Editable address Ω\';document.getElementById(\'address\').focus()");\n'
if 'new-tab Select all excludes' in (ROOT / 'test/text-editing/checks.ts').read_text(encoding='utf-8'):
    regression = ('test/text-editing/checks.ts', focus,
                  focus + '    await js(ui, "document.getElementById(\'address\').dispatchEvent(new Event(\'input\',{bubbles:true}))");\n')
else:
    regression = ('test/text-editing/checks.ts', '    privateProfile = createPrivateProfile(shield);\n',
                  check + '    privateProfile = createPrivateProfile(shield);\n')
apply('BUG-090 native selection regression', [regression,
    ('test/packaged/run.ts', '  assert.equal(native.passed, 51);\n', '  assert.equal(native.passed, 52);\n'),
])
