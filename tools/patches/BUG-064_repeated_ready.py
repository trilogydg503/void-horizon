"""Gate the cancel click on actual renderer readiness after repeated refused saves."""
from patchlib import apply

apply('BUG-064 repeated retry readiness', [
    ('test/save-as/run.ts', '''      answers.push(CANCEL);
      await evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]').click()`);''', '''      answers.push(CANCEL);
      await wait(async () => evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]')?.disabled === false`));
      await evaluate(ui, `document.querySelector('[data-id="${locked.id}"] [data-action=download-save-again]').click()`);'''),
])
