/** BUG-070: real completed transfers must not create an unlimited unanswered Save As queue. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { dialog, type BaseWindow, type SaveDialogReturnValue, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import type { HorizonShield } from '../../src/main/shield/shield';
import type { ShieldStatus } from '../../src/shared/browser';

const CANCEL: SaveDialogReturnValue = { canceled: true, filePath: '' };
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 15000;
  while (Date.now() < end) { if (await check()) return; await delay(25); }
  throw new Error('BUG-070 queue fixture timed out');
}
interface Gate { release: (answer: SaveDialogReturnValue) => void; promise: Promise<SaveDialogReturnValue> }
function gate(): Gate {
  let release!: Gate['release'];
  return { promise: new Promise((resolve) => { release = resolve; }), release };
}

export async function checkSaveQueue(root: string, profile: BrowsingProfile, status: ShieldStatus,
  shield: HorizonShield, origin: string, media: WebContents, folder: string): Promise<void> {
  const privateProfile = createPrivateProfile(shield);
  const shells = [new BrowserShell(root, profile, status), new BrowserShell(root, profile, status),
    new BrowserShell(root, privateProfile, status)];
  const queues = new Map<number, Gate[]>();
  const opened = new Map<number, number>();
  const current = new Map<number, number>();
  const allGates: Gate[] = [];
  const previousAsk = profile.downloads.askWhereToSave;
  // Earlier Save-failed fixtures deliberately retain their Unconfirmed files.
  const existingStaging = new Set(fs.readdirSync(profile.downloads.folder).filter((name) => name.startsWith('Unconfirmed')));
  const original = dialog.showSaveDialog.bind(dialog);
  dialog.showSaveDialog = (...args: unknown[]): Promise<SaveDialogReturnValue> => {
    const window = args[0] as BaseWindow;
    const ownerId = window.id;
    const next = queues.get(ownerId)?.shift();
    assert.ok(next, 'every dialog has a fixture answer');
    opened.set(ownerId, (opened.get(ownerId) ?? 0) + 1);
    current.set(ownerId, (current.get(ownerId) ?? 0) + 1);
    assert.equal(current.get(ownerId), 1, 'dialogs remain serialized per owner');
    return next.promise.finally(() => { current.set(ownerId, current.get(ownerId)! - 1); });
  };
  const answer = (shell: BrowserShell): Gate => {
    const next = gate(); allGates.push(next);
    const queue = queues.get(shell.window.id) ?? []; queue.push(next); queues.set(shell.window.id, queue);
    return next;
  };
  const start = async (shell: BrowserShell, tag: string) => {
    const lastId = shell.state().downloads.at(-1)?.id ?? 0;
    shell.tabs.active!.contents.downloadURL(`${origin}/file?name=queue-${tag}.bin&t=queue-${tag}`);
    await wait(() => (shell.state().downloads.at(-1)?.id ?? 0) > lastId);
    const id = shell.state().downloads.at(-1)!.id;
    await wait(() => !shell.state().downloads.find((row) => row.id === id)!.active);
    return shell.state().downloads.find((row) => row.id === id)!;
  };
  try {
    profile.downloads.setAskWhereToSave(true); privateProfile.downloads.setAskWhereToSave(true);
    for (const shell of shells) { shell.window.hide(); await shell.open(`${origin}/page`); }
    const first = shells[0]!;
    const initialGates: Gate[] = [];
    for (let index = 0; index < 8; index++) {
      initialGates.push(answer(first));
      const row = await start(first, `pending-${index}`);
      assert.equal(row.status, 'completed'); assert.equal(row.choosing, true);
    }
    assert.equal(opened.get(first.window.id), 1);
    const pendingIds = first.state().downloads.map((row) => row.id);
    const staging = fs.readdirSync(profile.downloads.folder).filter((name) => name.startsWith('Unconfirmed') && !existingStaging.has(name));
    assert.equal(staging.length, 8);
    const bytes = staging.map((name) => fs.readFileSync(path.join(profile.downloads.folder, name)));
    for (let index = 0; index < 105; index++) {
      const refused = await start(first, `refused-${index}`);
      assert.equal(refused.status, 'interrupted'); assert.equal(refused.choosing, false);
      assert.equal(refused.path, ''); assert.match(refused.detail, /Eight downloads are waiting for a save destination/);
      assert.ok(first.state().downloads.length <= 100);
    }
    assert.deepEqual(first.state().downloads.filter((row) => row.choosing).map((row) => row.id), pendingIds);
    assert.deepEqual(fs.readdirSync(profile.downloads.folder).filter((name) => name.startsWith('Unconfirmed') && !existingStaging.has(name)), staging);
    staging.forEach((name, index) => assert.deepEqual(fs.readFileSync(path.join(profile.downloads.folder, name)), bytes[index]));
    await first.command({ action: 'downloads-panel', open: true });
    await wait(async () => await first.ui.webContents.executeJavaScript("document.getElementById('download-list').textContent.includes('Eight downloads are waiting for a save destination')") === true);

    // A full window does not consume another normal owner's or private window's allowance.
    for (const other of shells.slice(1)) {
      answer(other);
      const row = await start(other, `other-${other.window.id}`);
      assert.equal(row.status, 'completed'); assert.equal(row.choosing, true);
      assert.equal(opened.get(other.window.id), 1);
    }
    const saved = path.join(folder, 'queue-first.bin');
    initialGates[0]!.release({ canceled: false, filePath: saved });
    await wait(() => first.state().downloads.find((row) => row.id === pendingIds[0])?.choosing === false);
    assert.deepEqual(fs.readFileSync(saved), bytes[0]);
    await wait(() => opened.get(first.window.id) === 2);
    answer(first);
    const resumed = await start(first, 'resumed');
    assert.equal(resumed.status, 'completed'); assert.equal(resumed.choosing, true);
    assert.equal(first.state().downloads.filter((row) => row.choosing).length, 8);
    const ticks: unknown = await media.executeJavaScript('window.retryAudioTicks');
    await wait(async () => (await media.executeJavaScript('window.retryAudioTicks') as unknown) !== ticks);
    assert.equal(await media.executeJavaScript("document.querySelector('audio').paused"), false);
    assert.equal(media.isCurrentlyAudible(), true);
  } finally {
    const contents = shells.flatMap((shell) => [shell.ui.webContents, ...shell.tabs.all.map((tab) => tab.contents)]);
    for (const shell of shells) shell.window.destroy();
    for (const pending of allGates) pending.release(CANCEL);
    await wait(() => contents.every((item) => item.isDestroyed()));
    await disposePrivateProfile(privateProfile);
    await wait(() => [...current.values()].every((count) => count === 0));
    profile.downloads.setAskWhereToSave(previousAsk); dialog.showSaveDialog = original;
    assert.deepEqual(new Set(fs.readdirSync(profile.downloads.folder).filter((name) => name.startsWith('Unconfirmed'))), existingStaging);
  }
}
