import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { frameCssSource } from '../../src/main/shield/frame-cosmetics';

test('filter CSS and hostile URLs stay data in the fixed frame operation', () => {
  const url = 'https://example.test/"; globalThis.pwned = true; //';
  const styles = '#x { display: none; } /* "); globalThis.pwned = true; // \u2028 </script> */';
  let received = '';
  class Sheet { replaceSync(value: string): void { received = value; } }
  const context = { location: { href: url }, CSSStyleSheet: Sheet, document: { adoptedStyleSheets: [] as Sheet[] }, pwned: false };
  vm.runInNewContext(frameCssSource(url, styles), context, { timeout: 100 });
  assert.equal(received, styles); assert.equal(context.pwned, false); assert.equal(context.document.adoptedStyleSheets.length, 1);
});

test('a navigation race refuses the prior document CSS', () => {
  const context = { location: { href: 'https://other.test/' }, CSSStyleSheet: class { constructor() { assert.fail('must not construct a sheet'); } } };
  vm.runInNewContext(frameCssSource('https://original.test/', '#x { display: none; }'), context, { timeout: 100 });
});
