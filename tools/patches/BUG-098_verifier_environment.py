"""Prevent ambient Node loader hooks; use an explicit trusted working directory."""
from patchlib import apply

apply('BUG-098 verifier environment', [
    ('scripts/install-from-share.ps1',
     "    $verifyProcess = Start-Process -FilePath $node -ArgumentList $verifyArgs -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $verifyWork 'stdout.txt') -RedirectStandardError (Join-Path $verifyWork 'stderr.txt')\n",
     """    $savedNodeOptions = [Environment]::GetEnvironmentVariable('NODE_OPTIONS', 'Process')
    $savedNodePath = [Environment]::GetEnvironmentVariable('NODE_PATH', 'Process')
    try {
        [Environment]::SetEnvironmentVariable('NODE_OPTIONS', $null, 'Process')
        [Environment]::SetEnvironmentVariable('NODE_PATH', $null, 'Process')
        $verifyProcess = Start-Process -FilePath $node -ArgumentList $verifyArgs -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $verifyWork 'stdout.txt') -RedirectStandardError (Join-Path $verifyWork 'stderr.txt')
    } finally {
        [Environment]::SetEnvironmentVariable('NODE_OPTIONS', $savedNodeOptions, 'Process')
        [Environment]::SetEnvironmentVariable('NODE_PATH', $savedNodePath, 'Process')
    }
"""),
    ('test/install/run.ts',
     "  const first = install(share, root, [desktop, start]);",
     """  const hook = path.join(TEMP, 'ambient-hook.cjs'); const hookMarker = path.join(TEMP, 'hook-ran.txt');
  fs.writeFileSync(hook, `require('node:fs').writeFileSync(${JSON.stringify(hookMarker)}, 'must not execute');`);
  const first = powershell(`$env:NODE_OPTIONS = ${quote('--require=' + hook)}; & ${quote(path.join(bootstrap, 'install.ps1'))} -Share ${quote(share)} -InstallRoot ${quote(root)} -ShortcutFolders ${quote(desktop)},${quote(start)} -Checks on -Yes`);
  assert.equal(fs.existsSync(hookMarker), false, 'ambient Node preload hooks cannot run in the verifier');
"""),
])
