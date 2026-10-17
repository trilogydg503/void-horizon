/** Read-only audit probes. Build first; no owner profile, network or clipboard access. */
import assert from 'node:assert/strict';
import console from 'node:console';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { cleanShareUrl } = require('../out/src/main/page-share.js');
const cases = [
  {
    name: 'YouTube search query survives removal of a share identifier',
    input: 'https://www.youtube.com/results?search_query=ambient+music&si=tracking',
    expected: 'https://www.youtube.com/results?search_query=ambient+music',
  },
  {
    name: 'YouTube redirect destination survives removal of a share identifier',
    input: 'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F&si=tracking',
    expected: 'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F',
  },
  {
    name: 'Watch-page time and video control',
    input: 'https://www.youtube.com/watch?v=fixture&t=42&si=tracking',
    expected: 'https://www.youtube.com/watch?v=fixture&t=42',
  },
  {
    name: 'Other-site functional-query control',
    input: 'https://example.com/search?q=ambient&utm_source=tracking',
    expected: 'https://example.com/search?q=ambient',
  },
];
const sharing = cases.map((item) => {
  const actual = cleanShareUrl(item.input);
  return { ...item, actual, matchesExpected: actual === item.expected };
});
for (const item of sharing.slice(2)) assert.equal(item.matchesExpected, true, item.name);

// Mammoth declares argparse for its CLI. Inspect the actual library path the viewer loads.
const mammoth = require('mammoth');
assert.equal(typeof mammoth.convertToHtml, 'function');
const loaded = Object.keys(require.cache).map((file) => file.replaceAll('\\', '/'));
const libraryLoads = {
  argparse: loaded.some((file) => file.includes('/node_modules/argparse/')),
  sprintf: loaded.some((file) => file.includes('/node_modules/sprintf-js/')),
};
let advisoryPrimitive;
try {
  require('sprintf-js').sprintf('%.1000000f', 1);
  advisoryPrimitive = 'No exception';
} catch (error) {
  advisoryPrimitive = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}
console.log(JSON.stringify({
  sharing,
  mammothLibraryLoads: libraryLoads,
  advisoryPrimitive,
  scope: 'Synthetic inputs only. Library-load observation is not proof of every possible call path.',
}, null, 2));
