/** Inert Netscape bookmark exports. No DOM, resource fetches or code evaluation. */
import fs from 'node:fs';
import path from 'node:path';
import { Parser } from 'htmlparser2';
import { requiresSeparateNetwork } from './address';
import { libraryTitle, libraryUrl, MAX_BOOKMARKS, MAX_URL } from './bookmarks';

export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const IMPORT_MAX_LINKS = 10000;
export interface ImportEntry { url: string; title: string }
export interface ParsedBookmarks { entries: ImportEntry[]; total: number; invalid: number; duplicates: number }

export function parseBookmarkHtml(bytes: Uint8Array): ParsedBookmarks {
  if (bytes.byteLength > IMPORT_MAX_BYTES) throw new Error('Bookmark file exceeds the 2 MiB limit.');
  let html: string;
  try { html = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new Error('Choose a UTF-8 bookmark HTML export. This file is not valid UTF-8.'); }
  const result: ParsedBookmarks = { entries: [], total: 0, invalid: 0, duplicates: 0 };
  const seen = new Set<string>();
  let marker = false; let listDepth = 0; let foundList = false;
  let anchor: { href: string; title: string } | undefined;
  let ignored = 0;
  const finish = (): void => {
    if (!anchor) return;
    const raw = anchor.href.trim();
    const url = raw.length <= MAX_URL * 2 && !/[\p{Cc}\p{Cf}]/u.test(raw) ? libraryUrl(raw) : undefined;
    if (!url || requiresSeparateNetwork(new URL(url).hostname)) result.invalid++;
    else if (seen.has(url)) result.duplicates++;
    else {
      seen.add(url); result.entries.push({ url, title: libraryTitle(anchor.title, url) });
      if (result.entries.length > MAX_BOOKMARKS) throw new Error('The export has more than 5000 valid unique bookmarks. Choose a smaller export.');
    }
    anchor = undefined;
  };
  const parser = new Parser({
    onprocessinginstruction(_name, data) { if (/^!doctype\s+netscape-bookmark-file-1(?:\s|$)/i.test(data)) marker = true; },
    onopentag(name, attributes) {
      if (name === 'script' || name === 'style') ignored++;
      if (name === 'dl') { listDepth++; foundList = true; }
      if (name === 'a' && listDepth > 0) {
        finish(); result.total++;
        if (result.total > IMPORT_MAX_LINKS) throw new Error('The export exceeds the 10000-link limit.');
        anchor = { href: attributes['href'] ?? '', title: '' };
      }
    },
    ontext(text) { if (anchor && ignored === 0) anchor.title += text.slice(0, Math.max(0, 4096 - anchor.title.length)); },
    onclosetag(name, implied) {
      if (name === 'a') {
        // An unclosed anchor at EOF is not an intentional complete bookmark.
        if (implied && parser.endIndex >= html.length) { if (anchor) { result.invalid++; anchor = undefined; } }
        else finish();
      }
      if (name === 'dl') listDepth = Math.max(0, listDepth - 1);
      if (name === 'script' || name === 'style') ignored = Math.max(0, ignored - 1);
    },
  }, { decodeEntities: true });
  parser.end(html);
  if (!marker || !foundList) throw new Error('Choose a Netscape bookmark HTML export from Brave, Chrome, Edge or Firefox.');
  return result;
}

/** Selected files only; bounded reads even if a file grows after its stat. Worker-only in production. */
export function readBookmarkExport(file: string): ParsedBookmarks {
  if (!/\.html?$/i.test(path.extname(file)) || /^(?:\\\\|\/\/)/.test(file)) throw new Error('Choose a local .html or .htm bookmark export.');
  if (!fs.lstatSync(file).isFile()) throw new Error('Choose a regular bookmark file, not a folder or symbolic link.');
  const handle = fs.openSync(file, 'r');
  try {
    const stat = fs.fstatSync(handle);
    if (!stat.isFile() || stat.size > IMPORT_MAX_BYTES) throw new Error('Choose a regular bookmark file no larger than 2 MiB.');
    const buffer = Buffer.alloc(IMPORT_MAX_BYTES + 1);
    let length = 0;
    while (length < buffer.length) {
      const read = fs.readSync(handle, buffer, length, buffer.length - length, null);
      if (read === 0) break;
      length += read;
    }
    return parseBookmarkHtml(buffer.subarray(0, length));
  } finally { fs.closeSync(handle); }
}
