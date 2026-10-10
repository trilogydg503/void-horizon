import { session as electronSession, type Session } from 'electron';
import { applyDefaultDenyPermissions } from './permissions';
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
}

const protectedProfiles = new WeakSet<BrowsingProfile>();
let privateCounter = 0;

/** True only for profiles created here, i.e. protected before any navigation. */
export function isProtectedProfile(profile: BrowsingProfile): boolean {
  return protectedProfiles.has(profile);
}

export function createNormalProfile(shield: HorizonShield, partition = 'persist:horizon'): BrowsingProfile {
  if (!partition.startsWith('persist:')) {
    throw new Error('Normal profiles must use a persistent partition');
  }
  return protect('normal', partition, shield);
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
  await profile.session.clearStorageData();
  await profile.session.clearCache();
  await profile.session.clearAuthCache();
  await profile.session.clearHostResolverCache();
}

function protect(kind: ProfileKind, partition: string, shield: HorizonShield): BrowsingProfile {
  const session = electronSession.fromPartition(partition);
  applyDefaultDenyPermissions(session);
  const pipeline = PolicyPipeline.install(session, shield);
  session.registerPreloadScript({ type: 'frame', filePath: COSMETIC_PRELOAD_PATH });
  const profile: BrowsingProfile = { kind, partition, session, pipeline };
  protectedProfiles.add(profile);
  return profile;
}
