import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isAllowedPopupTarget,
  isAllowedSubframeNavigation,
  isAllowedTopLevelNavigation,
  isPdfViewerFrame,
  isWebUrl,
} from '../../src/main/navigation-policy';

test('only the built-in PDF viewer extension is recognised as a PDF viewer frame', () => {
  assert.equal(isPdfViewerFrame('chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html'), true);
  for (const url of ['chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/index.html', 'https://mhjfbmdgcfjbbpaeojofohoefgiehjai/',
    'chrome://pdf-viewer/', 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai.evil/', 'not a url'])
    assert.equal(isPdfViewerFrame(url), false, url);
  // The general subframe policy itself still refuses every extension frame.
  assert.equal(isAllowedSubframeNavigation('chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html'), false);
});

test('isWebUrl accepts only http and https', () => {
  assert.equal(isWebUrl('https://example.com/'), true);
  assert.equal(isWebUrl('http://example.com/'), true);
  assert.equal(isWebUrl('HTTPS://EXAMPLE.COM'), true);
  for (const url of ['file:///C:/Windows/win.ini', 'javascript:alert(1)', 'chrome://settings', 'devtools://x', 'ftp://x', 'about:blank', 'not a url', '']) {
    assert.equal(isWebUrl(url), false, url);
  }
});

test('top-level navigations: http(s) and about:blank only', () => {
  assert.equal(isAllowedTopLevelNavigation('https://example.com'), true);
  assert.equal(isAllowedTopLevelNavigation('about:blank'), true);
  for (const url of ['about:config', 'file:///C:/', 'data:text/html,hi', 'blob:https://example.com/x', 'chrome://gpu', 'void://ui/']) {
    assert.equal(isAllowedTopLevelNavigation(url), false, url);
  }
});

test('subframes may use about:, data: and blob: but never file: or internal schemes', () => {
  for (const url of ['https://example.com', 'about:srcdoc', 'data:text/html,hi', 'blob:https://example.com/x']) {
    assert.equal(isAllowedSubframeNavigation(url), true, url);
  }
  for (const url of ['file:///C:/', 'chrome://gpu', 'devtools://devtools', 'void://ui/', 'ms-settings:']) {
    assert.equal(isAllowedSubframeNavigation(url), false, url);
  }
});

test('popup targets: http(s) and about:blank', () => {
  assert.equal(isAllowedPopupTarget('https://accounts.example.com/oauth'), true);
  assert.equal(isAllowedPopupTarget('about:blank'), true);
  assert.equal(isAllowedPopupTarget('file:///C:/'), false);
  assert.equal(isAllowedPopupTarget('mailto:a@b.c'), false);
});
