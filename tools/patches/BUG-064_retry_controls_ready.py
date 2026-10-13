"""Wait for actual enabled UI after async dialog cancellation before the next click."""
from patchlib import apply

apply('BUG-064 save retry UI readiness', [
    ('test/save-as/run.ts', 'await releaseLock(); releaseLock = async () => undefined;', 'await releaseLock(); releaseLock = () => Promise.resolve();'),
    ('test/save-as/run.ts', '''      answers.push(save(lockedTarget));
      await evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]').click()`);''', '''      answers.push(save(lockedTarget));
      await wait(async () => evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]')?.disabled === false`));
      await evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]').click()`);'''),
])
