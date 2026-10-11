"""Compile the red fixture's explicit localhost policy argument before production integration."""
from patchlib import apply
apply('YouTube player regression', [
    ('src/main/shield/cosmetics.ts',
     'export function installCosmeticIpc(isWebsiteTab: (contents: WebContents) => boolean): void {',
     'export function installCosmeticIpc(isWebsiteTab: (contents: WebContents) => boolean, fixturePlayerOrigins: readonly string[] = []): void {'),
])
