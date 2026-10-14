"""Name the failing HTTP stage and retain actual fixture state if the assertion recurs."""
from patchlib import apply

apply('BUG-066 fixture HTTP diagnostics', [
    ('test/https/run.ts', '''    removeActualTrust();
    await shell.command({ action: 'navigate', input: `${http.origin('site')}/basic.html?t=explicit-http` });''', '''    removeActualTrust();
    stage = 'explicit HTTP indicator';
    await shell.command({ action: 'navigate', input: `${http.origin('site')}/basic.html?t=explicit-http` });'''),
    ('test/https/run.ts', '''    await wait(() => evaluate<boolean>(shell.ui.webContents, "document.getElementById('security').textContent === 'HTTP · Not encrypted'"));''', '''    try {
      await wait(() => evaluate<boolean>(shell.ui.webContents, "document.getElementById('security').textContent === 'HTTP · Not encrypted'"));
    } catch (error: unknown) {
      console.error('HTTP fixture indicator evidence', JSON.stringify({
        tabs: shell.state().tabs.map(({ id, url, loading }) => ({ id, url, loading })),
        activeId: shell.state().activeId,
        indicator: await evaluate<string>(shell.ui.webContents, "document.getElementById('security').textContent").catch(() => '[unavailable]'),
      }));
      throw error;
    }'''),
])
