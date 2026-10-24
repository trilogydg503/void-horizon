"""Exercise native launch exceptions after current has switched (BUG-096)."""
from patchlib import apply

apply('BUG-096 launch regression', [
    ('test/app-update/helper.ts',
     "  stopStubs(); appFolder('0.1.3', 'hang', stub);\n",
     """  stopStubs(); appFolder('0.1.4', 'broken', stub);
  // Windows refuses this executable before a Process exists (unlike the early-exit case).
  fs.writeFileSync(path.join(INSTALL, 'app-0.1.4', 'VOID HORIZON.exe'), 'not a Windows executable');
  quitting = parent(1);
  const unlaunchable = helper('app-0.1.4', '0.1.4', 'update', quitting.pid, ['-StartTimeoutSeconds', '5']);
  assert.equal(unlaunchable.status, 1, unlaunchable.output);
  assert.equal(current(), 'app-0.1.1', unlaunchable.output);
  assert.equal(readResult(INSTALL)?.outcome, 'reverted');
  assert.equal(readResult(INSTALL)?.version, '0.1.4');
  assert.equal(launches().at(-1), '0.1.1', 'the working browser relaunches after a native launch exception');
  pass('an executable Windows cannot launch restores current and relaunches the working browser');

  stopStubs(); appFolder('0.1.3', 'hang', stub);
"""),
])
