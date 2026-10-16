/**
 * Markdown and DOCX conversion for the document viewer. Runs only inside
 * `document-convert-worker.ts` (heap and time limits). The output is untrusted HTML: the
 * sanitizer page cleans it before display. No network, no external file access.
 */
import MarkdownIt from 'markdown-it';
import mammoth from 'mammoth';
import { DOCX_MAX_BYTES } from './viewer-format';

export const ZIP_MAX_ENTRIES = 2000;
export const ZIP_MAX_UNCOMPRESSED = 128 * 1024 * 1024;
/** Declared expansion allowed for one entry larger than 1 MiB (zip-bomb guard). */
export const ZIP_MAX_RATIO = 200;

/** Only web links survive; relative ones resolve against the document's web source. */
export function webLink(raw: string, base: string): string | undefined {
  try {
    const url = base ? new URL(raw, base) : new URL(raw);
    return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}

/** Raw HTML off; `javascript:` and every other non-web link or image source is dropped. */
export function markdownToHtml(source: string, base: string): string {
  const md = new MarkdownIt({ html: false, linkify: true, typographer: false });
  md.core.ruler.push('horizon_web_links', (state) => {
    for (const block of state.tokens) for (const token of block.children ?? []) {
      const name = token.type === 'link_open' ? 'href' : token.type === 'image' ? 'src' : undefined;
      if (!name) continue;
      const target = webLink(String(token.attrGet(name) ?? ''), base);
      if (target) token.attrSet(name, target);
      else token.attrs = token.attrs?.filter(([key]) => key !== name) ?? null;
    }
  });
  return md.render(source);
}

/**
 * Check a ZIP's central directory before any decompression: entry count, declared sizes and
 * per-entry expansion. ZIP64 and encrypted entries are refused. The worker's heap and time
 * limits still bound archives whose declarations lie.
 */
export function inspectZip(bytes: Uint8Array): { entries: number; uncompressed: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minimum = Math.max(0, bytes.byteLength - 22 - 0xffff);
  let end = -1;
  for (let index = bytes.byteLength - 22; index >= minimum; index--) if (view.getUint32(index, true) === 0x06054b50) { end = index; break; }
  if (end < 0) throw new Error('This file is not a valid Word document (no ZIP directory).');
  const count = view.getUint16(end + 10, true);
  const size = view.getUint32(end + 12, true);
  const offset = view.getUint32(end + 16, true);
  if (count === 0xffff || size === 0xffffffff || offset === 0xffffffff) throw new Error('Large (ZIP64) Word documents are not previewed.');
  if (count > ZIP_MAX_ENTRIES) throw new Error('This Word document has too many parts to preview safely.');
  if (offset + size > end) throw new Error('This file is not a valid Word document (bad ZIP directory).');
  let position = offset;
  let uncompressed = 0;
  for (let entry = 0; entry < count; entry++) {
    if (position + 46 > end || view.getUint32(position, true) !== 0x02014b50) throw new Error('This file is not a valid Word document (bad ZIP entry).');
    if ((view.getUint16(position + 8, true) & 1) !== 0) throw new Error('Encrypted Word documents are not previewed.');
    const packed = view.getUint32(position + 20, true);
    const unpacked = view.getUint32(position + 24, true);
    if (unpacked > 1024 * 1024 && unpacked / Math.max(packed, 1) > ZIP_MAX_RATIO) throw new Error('This Word document expands too much to preview safely.');
    uncompressed += unpacked;
    if (uncompressed > ZIP_MAX_UNCOMPRESSED) throw new Error('This Word document is too large to preview safely.');
    position += 46 + view.getUint16(position + 28, true) + view.getUint16(position + 30, true) + view.getUint16(position + 32, true);
  }
  return { entries: count, uncompressed };
}

/** Read-only DOCX → HTML. Embedded images become data: URIs; linked external files are never read. */
export async function docxToHtml(bytes: Buffer): Promise<string> {
  if (bytes.byteLength > DOCX_MAX_BYTES) throw new Error('This Word document is too large to preview.');
  inspectZip(bytes);
  const result = await mammoth.convertToHtml({ buffer: bytes }, { externalFileAccess: false });
  return result.value;
}
