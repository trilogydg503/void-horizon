import { session as electronSession, webContents, type Session } from 'electron';
import path from 'node:path';
import { PermissionController } from './permissions';
import { PermissionStore } from './permission-store';
import { DownloadManager } from './downloads';
import { DocumentViewer } from './document-viewer';
import { COSMETIC_PRELOAD_PATH } from './shield/ghostery';
import { PolicyPipeline } from './shield/pipeline';
import type { HorizonShield } from './shield/shield';

export type ProfileKind = 'normal' | 'private';

/** A website session with Shield, permissions and cosmetics attached. */
export interface BrowsingProfile {
  readonly kind: ProfileKind;
  readonly partition: string;
  readonly session: Session;
  readonly pipeline: PolicyPipeline;
  readonly downloads: DownloadManager;
  readonly permissions: PermissionController;
  /** Fetch-once document views; cache files are removed with their tab, profile or at exit. */
  readonly viewer: DocumentViewer;
}

const protectedProfiles = new WeakSet<BrowsingProfile>();
let privateCounter = 0;

/** True only for profiles created here, i.e. protected before any navigation. */
export function isProtectedProfile(profile: BrowsingProfile): boolean {
  return protectedProfiles.has(profile);
}

export function createNormalProfile(shield: HorizonShield, partition = 'persist:horizon', permissionDirectory?: string): BrowsingProfile {
  if (!partition.startsWith('persist:')) {
    throw new Error('Normal profiles must use a persistent partition');
  }
  return protect('normal', partition, shield, permissionDirectory);
}

/** Each private window gets its own in-memory partition. */
export function createPrivateProfile(shield: HorizonShield): BrowsingProfile {
  privateCounter += 1;
  const partition = `horizon-private-${process.pid}-${privateCounter}`;
  const profile = protect('private', partition, shield);
  if (profile.session.isPersistent()) {
    throw new Error('Private profile session unexpectedly persistent');
  }
  return profile;
}

/**
 * Clear everything a private profile stored. Electron keeps in-memory
 * sessions alive until exit, so the data is cleared explicitly and the
 * partition name is never reused.
 */
export async function disposePrivateProfile(profile: BrowsingProfile): Promise<void> {
  if (profile.kind !== 'private') {
    throw new Error('Only private profiles can be disposed');
  }
  // Live renderers can race storage clearing; require their destruction before disposal.
  // A BaseWindow 'closed' event alone does not establish WebContentsView destruction.
  if (webContents.getAllWebContents().some((contents) => !contents.isDestroyed() && contents.session === profile.session)) {
    throw new Error('Close private website contents and await destruction before disposing their profile');
  }
  await profile.session.clearStorageData();
  await profile.session.clearCache();
  await profile.session.clearAuthCache();
  await profile.session.clearHostResolverCache();
  // Keep request protection active while service workers/storage are being cleared.
  profile.permissions.dispose();
  profile.viewer.dispose();
  profile.downloads.dispose();
  profile.pipeline.uninstall();
}

function protect(kind: ProfileKind, partition: string, shield: HorizonShield, permissionDirectory?: string): BrowsingProfile {
  const session = electronSession.fromPartition(partition);
  const permissions = new PermissionController(session, PermissionStore.open(kind === 'normal' ? permissionDirectory : undefined));
  const pipeline = PolicyPipeline.install(session, shield);
  session.registerPreloadScript({ type: 'frame', filePath: COSMETIC_PRELOAD_PATH });
  session.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'shield/youtube-preload.js') });
  // BUG-142: procedural cosmetics (bundled with Ghostery's matcher by scripts/bundle-preloads.mjs).
  session.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'shield/procedural-preload.js') });
  // BUG-143: VOID HORIZON's fixed scriptlets, selected by the lists' ##+js rules.
  session.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'shield/scriptlet-preload.js') });
  const viewer = DocumentViewer.install(session, partition.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
  const profile: BrowsingProfile = { kind, partition, session, pipeline, permissions, downloads: DownloadManager.install(session, kind), viewer };
  protectedProfiles.add(profile);
  return profile;
}
