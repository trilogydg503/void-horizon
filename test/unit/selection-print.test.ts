import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectionPrintHtml, selectionPrintUrl } from '../../src/main/selection-print';
import { printSelectionItem, SELECTION_PRINT_LIMIT } from '../../src/main/text-edit-policy';

test('Print selection page: the selection is escaped text under a no-load policy (owner request 2026-12-05)', () => {
  const html = selectionPrintHtml('<script>alert(1)</script>\n<img src="https://x.example/a.png"> & "q" \'s\' Ω 😀');
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;\n&lt;img src="https://x.example/a.png"&gt; &amp; "q" \'s\' Ω 😀</body>'));
  assert.equal((html.match(/<script/gi) ?? []).length, 0);
  assert.equal((html.match(/<img/gi) ?? []).length, 0);
  assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">/);
  assert.match(html, /<title>Selection<\/title>/);
  assert.match(html, /white-space:pre-wrap/);
  const url = selectionPrintUrl('Ω');
  assert.ok(url.startsWith('data:text/html;charset=utf-8;base64,'));
  assert.equal(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64').toString('utf8'), selectionPrintHtml('Ω'));
});

test('Print selection page: the worst-case selection at the limit stays under Chromium\'s 2 MiB URL limit', () => {
  for (const character of ['&', '<', 'Ω', '€', 'x'])
    assert.ok(selectionPrintUrl(character.repeat(SELECTION_PRINT_LIMIT)).length < 2 * 1024 * 1024, character);
  // Astral characters are two UTF-16 units and four UTF-8 bytes.
  assert.ok(selectionPrintUrl('😀'.repeat(SELECTION_PRINT_LIMIT / 2)).length < 2 * 1024 * 1024);
});

test('Print selection menu rule: website text outside fields, never a label, over-long disabled', () => {
  const at = (selectionText: string, isEditable = false): { isEditable: boolean; selectionText: string } => ({ isEditable, selectionText });
  assert.deepEqual(printSelectionItem(at('Hello'), 'https://site.example/'), { label: 'Print selection', enabled: true });
  assert.deepEqual(printSelectionItem(at('x'.repeat(SELECTION_PRINT_LIMIT)), 'https://site.example/'), { label: 'Print selection', enabled: true });
  assert.deepEqual(printSelectionItem(at('x'.repeat(SELECTION_PRINT_LIMIT + 1)), 'https://site.example/'), { label: 'Print selection (too long)', enabled: false });
  assert.equal(printSelectionItem(at('Hello', true), 'https://site.example/'), undefined);
  assert.equal(printSelectionItem(at(' \n\t'), 'https://site.example/'), undefined);
  assert.equal(printSelectionItem(at('Hello'), 'void://browser/index.html'), undefined);
  assert.equal(printSelectionItem(at('Hello'), 'horizon-viewer://document/' + 'a'.repeat(48)), undefined);
  assert.equal(printSelectionItem(at('Hello'), 'http://hidden.onion/'), undefined);
});
