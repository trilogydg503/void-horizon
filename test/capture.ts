import fs from 'node:fs';
import path from 'node:path';
import type { WebContents } from 'electron';

/**
 * Screenshots are inspection artifacts, not assertions. Chromium can refuse a capture
 * (`UnknownVizError`) when the native window has no fresh compositor frame, for example
 * while it is occluded on the owner's desktop (BUG-014). Retry with a repaint; if every
 * attempt fails, remove any stale image, print NOT CAPTURED and return false so the
 * caller never reports a screenshot that does not exist.
 */
export async function captureArtifact(contents: WebContents, file: string, attempts = 3, deadlineMs = 3000): Promise<boolean> {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let failure = 'empty image'; let tried = 0;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    tried = attempt;
    let deadline: NodeJS.Timeout | undefined;
    try {
      const image = await Promise.race([
        contents.capturePage(),
        new Promise<undefined>((resolve) => { deadline = setTimeout(() => resolve(undefined), deadlineMs); }),
      ]);
      if (image === undefined) {
        failure = `capture did not settle within ${deadlineMs} ms`;
        break; // No second native capture while the first remains pending.
      }
      if (!image.isEmpty()) { fs.writeFileSync(file, image.toPNG()); return true; }
      failure = 'empty image';
    } catch (error: unknown) {
      failure = error instanceof Error ? error.message : String(error);
    } finally { clearTimeout(deadline); }
    if (!contents.isDestroyed()) contents.invalidate();
    await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
  }
  fs.rmSync(file, { force: true });
  console.log(`NOT CAPTURED [artifact] ${path.basename(file)} after ${tried} attempts: ${failure}`);
  return false;
}
