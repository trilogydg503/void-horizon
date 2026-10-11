"""Keep private Shield active until service-worker/storage clearing completes."""
from patchlib import apply

apply('Private retirement order', [
('src/main/profiles.ts', '''  profile.downloads.dispose();
  profile.pipeline.uninstall();
  await profile.session.clearStorageData();
  await profile.session.clearCache();
  await profile.session.clearAuthCache();
  await profile.session.clearHostResolverCache();''', '''  await profile.session.clearStorageData();
  await profile.session.clearCache();
  await profile.session.clearAuthCache();
  await profile.session.clearHostResolverCache();
  // Keep request protection active while service workers/storage are being cleared.
  profile.downloads.dispose();
  profile.pipeline.uninstall();'''),
])
