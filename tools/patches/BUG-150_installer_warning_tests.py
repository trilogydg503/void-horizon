"""BUG-150 regression: the first-install script warns when Smart App Control is on, before anything is created.

The child PowerShell shadows Get-ItemProperty and Read-Host with functions, so every state is tested without touching
the registry. Nothing in the installer exists only for tests.

Run: python "tools\\patches\\BUG-150_installer_warning_tests.py"  (idempotent)
"""
from patchlib import apply

ANCHOR = "  const homeShare = '\\\\\\\\HOME-PC\\\\VoidHorizonUpdates';\n"
STAGE = """  // BUG-150: Smart App Control blocks the unsigned browser. Say so first, and default to not installing.
  // Function shadows stand in for the registry value and the keyboard; the installer itself has no test switch.
  const withPolicy = (state: number | null, name: string, reply: string | null): { status: number | null; output: string; root: string } => {
    const policyRoot = path.join(TEMP, name);
    const shadows = [
      `function global:Get-ItemProperty { [CmdletBinding()] param([string]$LiteralPath) if ($LiteralPath -notlike 'HKLM:*CI\\\\Policy') { throw "unexpected read: $LiteralPath" } ${state === null ? '' : `[pscustomobject]@{ VerifiedAndReputablePolicyState = ${state} }`} }`,
      `function global:Read-Host($prompt) { Write-Host "PROMPT: $prompt"; '${reply ?? ''}' }`,
    ].join('; ');
    const done = powershell(`${shadows}; & ${quote(path.join(bootstrap, 'install.ps1'))} -Share ${quote(share)} -InstallRoot ${quote(policyRoot)} -ShortcutFolders ${quote(deniedLinks)} -Checks on${reply === null ? ' -Yes' : ''}`);
    return { ...done, root: policyRoot };
  };
  for (const [name, reply] of [['sac-unattended', null], ['sac-enter', ''], ['sac-no', 'n']] as const) {
    const warned = withPolicy(1, name, reply);
    assert.equal(warned.status, 0, warned.output);
    assert.match(warned.output, /Smart App Control is ON/); assert.match(warned.output, /Nothing was installed/);
    if (reply !== null) assert.match(warned.output, /PROMPT: Install VOID HORIZON anyway\\? \\[y\\/N\\]/);
    assert.equal(fs.existsSync(warned.root), false); assert.deepEqual(entries(deniedLinks), []);
  }
  const insisted = withPolicy(1, 'sac-yes', 'y');
  assert.equal(insisted.status, 0, insisted.output); assert.match(insisted.output, /Smart App Control is ON/);
  assert.equal(insisted.output.match(/PROMPT:/g)?.length, 1, 'one question, not two');
  assert.ok(fs.existsSync(path.join(insisted.root, 'current', 'VOID HORIZON.exe')), insisted.output);
  fs.rmSync(path.join(deniedLinks, 'VOID HORIZON.lnk'));
  const evaluating = withPolicy(2, 'sac-evaluating', '');
  assert.equal(evaluating.status, 0, evaluating.output); assert.match(evaluating.output, /Smart App Control is being evaluated/);
  assert.match(evaluating.output, /PROMPT: Install VOID HORIZON\\? \\[Y\\/n\\]/);
  assert.ok(fs.existsSync(path.join(evaluating.root, 'current', 'VOID HORIZON.exe')), evaluating.output);
  fs.rmSync(path.join(deniedLinks, 'VOID HORIZON.lnk'));
  for (const [name, state] of [['sac-off', 0], ['sac-unknown', null]] as const) {
    const quiet = withPolicy(state, name, '');
    assert.equal(quiet.status, 0, quiet.output); assert.doesNotMatch(quiet.output, /Smart App Control/);
    assert.ok(fs.existsSync(path.join(quiet.root, 'current', 'VOID HORIZON.exe')), quiet.output);
    fs.rmSync(path.join(deniedLinks, 'VOID HORIZON.lnk'));
  }
  pass('BUG-150: with Smart App Control on the installer warns and installs only after an explicit yes; evaluation is noted; off is silent');

"""

apply('BUG-150_installer_warning_tests', [('test/install/run.ts', ANCHOR, STAGE + ANCHOR)])
