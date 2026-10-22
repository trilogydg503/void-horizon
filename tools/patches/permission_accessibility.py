"""Extend keyboard/geometry regression inventory for the native details summary."""
from patchlib import already_applied, apply

already_applied('Permission accessibility', [
    ('test/accessibility/run.ts', 'Site permissions summary and choices support keyboard grant/revoke'),
])

apply('Permission accessibility', [
('test/accessibility/run.ts', "#${panel} select:not(:disabled)`;", "#${panel} select:not(:disabled), #${panel} summary`;"),
('test/accessibility/run.ts', "'#${panel} button,#${panel} input,#${panel} select'", "'#${panel} button,#${panel} input,#${panel} select,#${panel} summary'"),
('test/accessibility/run.ts', "    await check('browser tab focus has accurate roles and manual arrow-key navigation', async () => {", '''    await check('Site permissions summary and choices support keyboard grant/revoke with contained focus', async () => {
      await command({ action: 'shield-panel', open: true });
      await evaluate(ui, "document.querySelector('#site-permissions summary').focus()"); await key(ui, 'Enter');
      await wait(async () => evaluate(ui, "document.getElementById('site-permissions').open"));
      await evaluate(ui, "document.getElementById('permission-camera').focus()"); await key(ui, 'End'); await key(ui, 'Enter');
      await wait(() => shell.state().permissions.grants.some((g) => g.kind === 'camera'));
      await key(ui, 'Home'); await key(ui, 'Enter');
      await wait(() => !shell.state().permissions.grants.some((g) => g.kind === 'camera'));
      await evaluate(ui, "document.querySelectorAll('#shield-panel button:not(:disabled)').item(0).focus()");
      await key(ui, 'Tab', true);
      assert.ok(await evaluate(ui, "document.getElementById('shield-panel').contains(document.activeElement)"));
      await key(ui, 'Escape'); assert.equal(await evaluate(ui, 'document.activeElement.id'), 'shield');
      await evaluate(ui, "document.getElementById('site-permissions').open=false");
    });
    await check('browser tab focus has accurate roles and manual arrow-key navigation', async () => {'''),
])
