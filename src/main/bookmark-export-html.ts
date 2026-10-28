import { type BookmarkStore, LIBRARY_MAX_BYTES, libraryTitle, libraryUrl } from './bookmarks';
import { requiresSeparateNetwork } from './address';

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
/** Inert UTF-8 Netscape bookmark HTML; folder names, titles and addresses are escaped. */
export function bookmarkHtml(store: Pick<BookmarkStore, 'list' | 'listFolders'>): string {
  const rows = ['<!DOCTYPE NETSCAPE-Bookmark-file-1>', '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">', '<TITLE>VOID HORIZON Bookmarks</TITLE>', '<H1>Bookmarks</H1>', '<DL><p>'];
  const entries = store.list().reverse();
  const links = (folderId?: number): void => {
    for (const item of entries.filter(item => item.folderId === folderId)) {
      const url = libraryUrl(item.url);
      if (!url || requiresSeparateNetwork(new URL(url).hostname)) continue;
      rows.push(`  <DT><A HREF="${escape(url)}" ADD_DATE="${Math.floor(item.addedAt / 1000)}">${escape(libraryTitle(item.title, url))}</A>`);
    }
  };
  links();
  for (const folder of store.listFolders()) {
    rows.push(`  <DT><H3>${escape(folder.name)}</H3>`, '  <DL><p>'); links(folder.id); rows.push('  </DL><p>');
  }
  rows.push('</DL><p>', '');
  const html = rows.join('\n');
  if (Buffer.byteLength(html, 'utf8') > LIBRARY_MAX_BYTES) throw new Error('Bookmark export exceeds 32 MiB');
  return html;
}
