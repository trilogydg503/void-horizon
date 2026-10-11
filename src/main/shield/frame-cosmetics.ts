import { webFrameMain, type WebContents } from 'electron';
import { isWebUrl } from '../navigation-policy';
import { PolicyPipeline } from './pipeline';
import { siteOf } from './site';

/** Fixed unprivileged DOM operation. Downloaded CSS is a JSON string, never code. */
export function frameCssSource(url: string, styles: string): string {
  return `(() => {
    if (location.href !== ${JSON.stringify(url)}) return;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(${JSON.stringify(styles)});
    document.adoptedStyleSheets.push(sheet);
  })()`;
}

/** Attach once when a TabManager adopts website contents, before navigation. */
export function attachFrameCosmetics(contents: WebContents): void {
  contents.on('did-frame-finish-load', (_event, isMainFrame, processId, routingId) => {
    if (isMainFrame || contents.isDestroyed()) return;
    try {
      const frame = webFrameMain.fromId(processId, routingId);
      if (!frame || frame.detached || frame.parent === null || frame.top !== contents.mainFrame ||
          !isWebUrl(frame.url) || !isWebUrl(contents.mainFrame.url)) return;
      const pipeline = PolicyPipeline.forSession(contents.session);
      if (!pipeline || pipeline.exceptions.has(siteOf(contents.mainFrame.url))) return;
      const { styles } = pipeline.shieldEngine.cosmeticsFor(frame.url, undefined);
      if (!styles || styles.length > 2 * 1024 * 1024) return;
      // Electron has no frame-specific insertCSS API, and subframe preloads would
      // require nodeIntegrationInSubFrames. This fixed page-world CSSOM operation
      // exposes no IPC/Node bridge and does not execute engine scriptlet outputs.
      void frame.executeJavaScript(frameCssSource(frame.url, styles)).catch(() => undefined);
    } catch { /* A frame can disappear during navigation; protection stays attached. */ }
  });
}
