"""BUG-123 follow-up: the packaged companion history check still expected the old deep-URL completion.

The rc-0-1-8 package gate timed out at this stage: typing `cdn.local` now yields the
site `cdn.local:<port>`, and the exact visited URL needs a typed path.
"""
from patchlib import apply

OLD = """    await js(shell.ui.webContents, "{const a=document.getElementById('address');a.focus();a.value='cdn.local';a.setSelectionRange(9,9);a.dispatchEvent(new InputEvent('input',{inputType:'insertText'}));}");
    await wait(() => js<boolean>(shell.ui.webContents, `document.getElementById('address').value === ${JSON.stringify(historyUrl.slice(7))}`));
"""

NEW = """    const typeAddress = (text: string): Promise<unknown> => js(shell.ui.webContents,
      `{const a=document.getElementById('address');a.focus();a.value=${JSON.stringify(text)};a.setSelectionRange(${text.length},${text.length});a.dispatchEvent(new InputEvent('input',{inputType:'insertText'}));}`);
    // BUG-123: a hostname completes to the site only; a typed path completes the exact visited URL.
    const cdnSite = fixture.origin('cdn').slice(7);
    await typeAddress('cdn.local');
    await wait(() => js<boolean>(shell.ui.webContents, `document.getElementById('address').value === ${JSON.stringify(cdnSite)}`));
    await typeAddress(`${cdnSite}/b`);
    await wait(() => js<boolean>(shell.ui.webContents, `document.getElementById('address').value === ${JSON.stringify(historyUrl.slice(7))}`));
"""

apply('BUG-123_packaged_expectation', [
    ('test/packaged/daily-features.ts', OLD, NEW),
    ('test/packaged/daily-features.ts',
     "    pass('ASAR history-only inline completion has no requests/writes while typing, submits the exact URL and clears immediately');",
     "    pass('ASAR history completion offers the site from a hostname and the exact URL once a path is typed; no requests/writes while typing; clears immediately');"),
])
