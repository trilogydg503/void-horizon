/** ASAR-only fixture: inspect the retired in-memory session, never the owner's profile. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WebContentsView, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import { PolicyPipeline } from '../../src/main/shield/pipeline';
import { WEBSITE_WEB_PREFERENCES } from '../../src/main/tabs';
import type { FixtureServer } from '../fixtures/server';

interface StorageSnapshot {
  local: string | null; cookie: string; databases: string[]; indexed: string | null;
  caches: string[]; cached: string | null; workers: number;
}
const DATABASE = 'packaged-storage';
const CACHE = 'packaged-storage';
const EMPTY: StorageSnapshot = { local: null, cookie: '', databases: [], indexed: null, caches: [], cached: null, workers: 0 };
async function wait(check: () => boolean, label: string): Promise<void> {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw new Error(`Packaged storage timeout: ${label}`);
}
async function snapshot(contents: WebContents): Promise<StorageSnapshot> {
  return await contents.executeJavaScript(`(async () => {
    const databases = (await indexedDB.databases()).map(db => db.name).sort();
    const names = (await caches.keys()).sort();
    let indexed = null; let cached = null;
    if (databases.includes('${DATABASE}')) indexed = await new Promise((resolve, reject) => {
      const open = indexedDB.open('${DATABASE}'); open.onerror = () => reject(open.error);
      open.onsuccess = () => { const db = open.result; const tx = db.transaction('entries');
        const get = tx.objectStore('entries').get('scope'); get.onsuccess = () => resolve(get.result ?? null);
        get.onerror = () => reject(get.error); tx.oncomplete = () => db.close(); };
    });
    if (names.includes('${CACHE}')) {
      const response = await (await caches.open('${CACHE}')).match('/packaged-stored');
      cached = response ? await response.text() : null;
    }
    return { local: localStorage.getItem('packaged-scope'), cookie: document.cookie,
      databases, indexed, caches: names, cached, workers: (await navigator.serviceWorker.getRegistrations()).length };
  })()`) as StorageSnapshot;
}
async function populate(contents: WebContents, label: string): Promise<StorageSnapshot> {
  await contents.executeJavaScript(`(async () => {
    localStorage.setItem('packaged-scope', ${JSON.stringify(label)});
    document.cookie = 'packaged-scope=' + ${JSON.stringify(label)} + '; SameSite=Lax; Path=/';
    await new Promise((resolve, reject) => {
      const open = indexedDB.open('${DATABASE}', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('entries');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => { const db = open.result; const tx = db.transaction('entries', 'readwrite');
        tx.objectStore('entries').put(${JSON.stringify(label)}, 'scope');
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => { db.close(); reject(tx.error); }; };
    });
    await (await caches.open('${CACHE}')).put('/packaged-stored', new Response(${JSON.stringify(label)}));
    await navigator.serviceWorker.register('/sw.js?t=packaged-storage-' + ${JSON.stringify(label)});
    await navigator.serviceWorker.ready;
  })()`);
  const state = await snapshot(contents);
  assert.deepEqual(state, { local: label, cookie: `packaged-scope=${label}`, databases: [DATABASE],
    indexed: label, caches: [CACHE], cached: label, workers: 1 });
  return state;
}
async function closePrivate(shell: BrowserShell, profile: BrowsingProfile): Promise<void> {
  const contents = [...shell.tabs.all.map((tab) => tab.contents), shell.ui.webContents];
  shell.window.close();
  await wait(() => shell.window.isDestroyed() && contents.every((item) => item.isDestroyed()), 'private contents destroyed');
  await disposePrivateProfile(profile);
  assert.deepEqual(await profile.session.cookies.get({}), []);
  assert.equal(profile.session.listenerCount('will-download'), 0);
  assert.equal(PolicyPipeline.forSession(profile.session), undefined);
  assert.equal(profile.pipeline.exceptions.size, 0);
}
async function inspectRetired(profile: BrowsingProfile, address: string): Promise<void> {
  const probe = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: profile.session } });
  const contents = probe.webContents;
  try {
    await contents.loadURL(address);
    assert.deepEqual(await contents.executeJavaScript('[typeof require, typeof process, typeof window.horizon]'), ['undefined', 'undefined', 'undefined']);
    assert.deepEqual(await snapshot(contents), EMPTY);
  } finally {
    contents.close();
    await wait(() => contents.isDestroyed(), 'retired probe destroyed');
  }
}

export async function verifyPrivateStorage(root: string, normal: BrowserShell, first: BrowserShell, fixture: FixtureServer, pass: (name: string) => void): Promise<void> {
  const normalTab = normal.tabs.active!;
  const firstTab = first.tabs.active!;
  const privateProfile = firstTab.profile;
  const address = `${fixture.origin('site')}/perm.html?t=packaged-storage`;
  // This fixture loops every two seconds; currentTime can wrap during storage setup.
  const normalMedia = await normalTab.contents.executeJavaScript(`{
    window.packagedAudioUpdates = 0; window.packagedAudioUpdate = () => window.packagedAudioUpdates++;
    document.querySelector('audio').addEventListener('timeupdate', window.packagedAudioUpdate);
    ({ marker: window.pageMarker });
  }`) as { marker: number };
  const normalBefore = await populate(normalTab.contents, 'normal');
  await first.tabs.navigate(firstTab, address);
  assert.deepEqual(await snapshot(firstTab.contents), EMPTY);
  const privateBefore = await populate(firstTab.contents, 'private');
  assert.equal(privateProfile.session.storagePath, null); assert.equal(privateProfile.session.isPersistent(), false);
  pass('packaged private cookies, local storage, IndexedDB records, cache bytes and service workers are positively populated in memory');

  const secondProfile = createPrivateProfile(normalTab.profile.pipeline.shieldEngine);
  const second = new BrowserShell(root, secondProfile, normal.state().shield);
  await second.open(address); second.window.show();
  const secondTab = second.tabs.active!;
  assert.deepEqual(await snapshot(secondTab.contents), EMPTY);
  const secondBefore = await populate(secondTab.contents, 'second');
  assert.deepEqual(await snapshot(firstTab.contents), privateBefore);
  assert.deepEqual(await snapshot(normalTab.contents), normalBefore);
  pass('packaged normal and two private windows isolate all five storage backends on the same origin');

  await firstTab.contents.executeJavaScript("{ const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob(['saved private fixture'])); link.download = 'private-storage.txt'; link.click(); }", true);
  await wait(() => first.state().downloads.at(-1)?.status === 'completed', 'private file saved');
  const saved = first.state().downloads.at(-1)!.path;
  const owner = first.window.id;
  await closePrivate(first, privateProfile);
  assert.equal(privateProfile.downloads.list(owner).length, 0);
  assert.equal(fs.readFileSync(saved, 'utf8'), 'saved private fixture');
  assert.match(fs.readFileSync(`${saved}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
  await inspectRetired(privateProfile, address);
  pass('packaged retired private session is empty across all five storage backends; handlers/rows are gone and saved downloads remain');

  assert.deepEqual(await snapshot(secondTab.contents), secondBefore);
  assert.deepEqual(await snapshot(normalTab.contents), normalBefore);
  const normalAfter = await normalTab.contents.executeJavaScript('({ marker: window.pageMarker, updates: window.packagedAudioUpdates, paused: document.querySelector("audio").paused })') as { marker: number; updates: number; paused: boolean };
  assert.equal(normalAfter.marker, normalMedia.marker); assert.equal(normalAfter.paused, false);
  assert.ok(normalAfter.updates > 0, 'normal audio advances through storage setup and private cleanup');
  assert.equal(normalTab.contents.isCurrentlyAudible(), true);
  await normalTab.contents.executeJavaScript("document.querySelector('audio').removeEventListener('timeupdate', window.packagedAudioUpdate)");
  assert.equal(PolicyPipeline.forSession(normalTab.profile.session), normalTab.profile.pipeline);
  assert.equal(normalTab.profile.session.listenerCount('will-download'), 1);
  await closePrivate(second, secondProfile); await inspectRetired(secondProfile, address);
  pass('packaged private cleanup preserves the other private window, normal storage and started audio; second disposal clears independently');
}
