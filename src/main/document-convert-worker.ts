/** Worker thread for document conversion; started per document by `convertDocument`. */
import fs from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';
import { docxToHtml, markdownToHtml } from './document-convert';
import { DOCX_MAX_BYTES, MARKDOWN_MAX_BYTES } from './viewer-format';

interface Job { kind: 'markdown' | 'docx'; file: string; base: string }
const job = workerData as Job;

async function run(): Promise<string> {
  const stat = fs.lstatSync(job.file);
  if (!stat.isFile()) throw new Error('The local copy is not a regular file.');
  if (job.kind === 'markdown') {
    if (stat.size > MARKDOWN_MAX_BYTES) throw new Error('This Markdown file is too large to render.');
    return markdownToHtml(fs.readFileSync(job.file, 'utf8'), job.base);
  }
  if (stat.size > DOCX_MAX_BYTES) throw new Error('This Word document is too large to preview.');
  return docxToHtml(fs.readFileSync(job.file));
}

run().then(
  (html) => parentPort?.postMessage({ ok: true, html }),
  (error: unknown) => parentPort?.postMessage({ ok: false, detail: error instanceof Error ? error.message : 'The document could not be converted.' }),
);
