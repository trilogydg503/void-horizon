import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { findInstallation, keptPrevious, markStarted, previousVersion, readResult, saveChecks, RESULT_FILE, STARTED_FILE, type HelperResult } from '../../src/main/update/install-config';
import { parseCommand } from '../../src/shared/browser';

function layout(): { root: string; exe: string; cleanup: () => void } {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'vh-config-')));
  const root = path.join(base, 'VOID HORIZON');
  for (const version of ['0.0.9', '0.1.0', '0.1.1']) {
    fs.mkdirSync(path.join(root, `app-${version}`), { recursive: true });
    fs.writeFileSync(path.join(root, `app-${version}`, 'VOID HORIZON.exe'), version);
  }
  fs.symlinkSync(path.join(root, 'app-0.1.1'), path.join(root, 'current'), 'junction');
  fs.writeFileSync(path.join(root, 'install.json'), JSON.stringify({ schema: 1, share: '\\\\desk\\VoidHorizonUpdates', checks: true }));
  return { root, exe: path.join(root, 'current', 'VOID HORIZON.exe'), cleanup: () => fs.rmSync(base, { recursive: true, force: true }) };
}

test('an installed copy is found through the current junction and also when started from its own folder', () => {
  const { root, exe, cleanup } = layout();
  try {
    const found = findInstallation(exe, '0.1.1', true);
    assert.ok(found.installed);
    assert.equal(found.installation.active.toLowerCase(), path.join(root, 'app-0.1.1').toLowerCase());
    assert.deepEqual({ share: found.installation.share, checks: found.installation.checks, previous: found.installation.previous, version: found.installation.version },
      { share: '\\\\desk\\VoidHorizonUpdates', checks: true, previous: '0.1.0', version: '0.1.1' });
    const direct = findInstallation(path.join(root, 'app-0.1.1', 'VOID HORIZON.exe'), '0.1.1', true);
    assert.ok(direct.installed);
  } finally { cleanup(); }
});

test('source runs, foreign folders, version mismatches and bad install.json never update', () => {
  const { root, exe, cleanup } = layout();
  try {
    const reason = (lookup: ReturnType<typeof findInstallation>): string => (lookup.installed ? '' : lookup.reason);
    assert.match(reason(findInstallation(exe, '0.1.1', false)), /not installed from an update share/);
    assert.match(reason(findInstallation('C:\\Void Horizon\\release\\x\\VOID HORIZON-win32-x64\\VOID HORIZON.exe', '0.1.1', true)), /not installed from an update share/);
    assert.match(reason(findInstallation(exe, '0.2.0', true)), /does not match this version/);
    for (const bad of ['{', JSON.stringify({ schema: 1, share: 'relative\\share', checks: true }), JSON.stringify({ schema: 1, share: '\\\\desk\\s', checks: 'yes' }),
      JSON.stringify({ schema: 1, checks: true }), JSON.stringify({ schema: 1, share: `\\\\desk\\${'s'.repeat(400)}`, checks: true })]) {
      fs.writeFileSync(path.join(root, 'install.json'), bad);
      assert.match(reason(findInstallation(exe, '0.1.1', true)), /install\.json is (not valid|unreadable)/, bad);
    }
    fs.writeFileSync(path.join(root, 'install.json'), JSON.stringify({ schema: 2, share: '\\\\desk\\s', checks: true }));
    assert.match(reason(findInstallation(exe, '0.1.1', true)), /from a newer version/);
    fs.rmSync(path.join(root, 'install.json'));
    assert.match(reason(findInstallation(exe, '0.1.1', true)), /install\.json is missing/);
  } finally { cleanup(); }
});

test('the previous version is the highest kept lower version that contains the browser', () => {
  const { root, cleanup } = layout();
  try {
    assert.equal(previousVersion(root, '0.1.1'), '0.1.0');
    assert.equal(previousVersion(root, '0.1.0'), '0.0.9');
    assert.equal(previousVersion(root, '0.0.9'), '');
    fs.rmSync(path.join(root, 'app-0.1.0', 'VOID HORIZON.exe'));
    assert.equal(previousVersion(root, '0.1.1'), '0.0.9');
    fs.mkdirSync(path.join(root, 'app-0.10.0'));
    fs.writeFileSync(path.join(root, 'app-0.10.0', 'VOID HORIZON.exe'), 'x');
    assert.equal(previousVersion(root, '0.11.0'), '0.10.0');
  } finally { cleanup(); }
});

test('BUG-116: after an update the kept previous version is the one the helper reports, not every folder still on disk', () => {
  const { root, cleanup } = layout();
  try {
    const result = (outcome: HelperResult['outcome'], version: string, previous: string): HelperResult => ({ outcome, version, previous, at: new Date().toISOString(), detail: '' });
    assert.equal(keptPrevious(root, '0.1.1', result('updated', '0.1.1', '0.0.9')), '0.0.9', 'app-0.1.0 is being removed');
    assert.equal(keptPrevious(root, '0.1.1', undefined), '0.1.0');
    assert.equal(keptPrevious(root, '0.1.1', result('updated', '0.1.0', '0.0.9')), '0.1.0', 'an older update result says nothing about this version');
    assert.equal(keptPrevious(root, '0.1.1', result('rolled-back', '0.1.2', '0.1.1')), '0.1.0');
    assert.equal(keptPrevious(root, '0.1.1', result('updated', '0.1.1', '')), '');
    assert.equal(keptPrevious(root, '0.1.1', result('updated', '0.1.1', '0.1.1')), '', 'never the running version');
    fs.rmSync(path.join(root, 'app-0.0.9'), { recursive: true });
    assert.equal(keptPrevious(root, '0.1.1', result('updated', '0.1.1', '0.0.9')), '', 'a reported folder that is gone is not offered');
  } finally { cleanup(); }
});

test('saving the checks choice keeps the share; markers and helper results are validated', () => {
  const { root, exe, cleanup } = layout();
  try {
    const found = findInstallation(exe, '0.1.1', true);
    assert.ok(found.installed);
    const off = saveChecks(found.installation, false);
    assert.equal(off.checks, false);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, 'install.json'), 'utf8')), { schema: 1, share: '\\\\desk\\VoidHorizonUpdates', checks: false });
    markStarted(found.installation, 1234);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, STARTED_FILE), 'utf8')), { schema: 1, version: '0.1.1', pid: 1234 });
    const result = { schema: 1, outcome: 'reverted', version: '0.1.2', previous: '0.1.1', at: '2026-10-23T20:00:00.000Z', detail: 'did not start' };
    fs.writeFileSync(path.join(root, RESULT_FILE), JSON.stringify(result));
    assert.deepEqual(readResult(root), { outcome: 'reverted', version: '0.1.2', previous: '0.1.1', at: result.at, detail: 'did not start' });
    for (const bad of [{ ...result, outcome: 'hacked' }, { ...result, version: '1' }, { ...result, previous: 'x' }, { ...result, at: 'soon' }, { ...result, detail: 'x'.repeat(501) }]) {
      fs.writeFileSync(path.join(root, RESULT_FILE), JSON.stringify(bad));
      assert.equal(readResult(root), undefined);
    }
  } finally { cleanup(); }
});

test('app-update commands accept only their exact shapes', () => {
  assert.deepEqual(parseCommand({ action: 'about-panel', open: true }), { action: 'about-panel', open: true });
  assert.deepEqual(parseCommand({ action: 'app-update-checks', enabled: false }), { action: 'app-update-checks', enabled: false });
  for (const action of ['app-update-check', 'app-update-restart', 'app-update-rollback', 'app-update-return']) assert.deepEqual(parseCommand({ action }), { action });
  for (const bad of [{ action: 'about-panel', open: 'yes' }, { action: 'app-update-checks', enabled: 1 }, { action: 'app-update-restart', version: '9.9.9' },
    { action: 'app-update-check', share: '\\\\evil\\share' }, { action: 'app-update-rollback', confirmed: true }]) {
    assert.throws(() => parseCommand(bad), /Invalid command payload/);
  }
});
