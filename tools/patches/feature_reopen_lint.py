from patchlib import apply
apply('feature_reopen_lint', [
    ('test/reopen/run.ts', 'const original = dialog.showMessageBoxSync;', 'const original = dialog.showMessageBoxSync.bind(dialog);'),
])
