/**
 * BUG-129: Google's sign-in pages see Electron's own user agent; every other site keeps BUG-120's plain form.
 *
 * Measured by other Electron browsers (stablyai/orca#11518, aurigax-ai/ostia#626): a Chrome-shaped user agent
 * on an Electron engine lands on /v3/signin/rejected, while the unmodified Electron identity reaches the password step.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GOOGLE_SIGN_IN_HOSTS, identityFor, isSignInDocument, standardUserAgent } from '../../src/main/user-agent';

const RUNTIME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) VOIDHORIZON/0.1.13 Chrome/156.0.8078.48 Electron/45.2.2 Safari/537.36';
const PLAIN = standardUserAgent(RUNTIME);

test('only the two Google account hosts are sign-in hosts', () => {
  assert.deepEqual([...GOOGLE_SIGN_IN_HOSTS], ['accounts.google.com', 'accounts.youtube.com']);
});

test('sign-in documents are matched by exact host over http(s) only', () => {
  for (const url of [
    'https://accounts.google.com/v3/signin/identifier?continue=https%3A%2F%2Fwww.youtube.com%2F',
    'https://ACCOUNTS.Google.com/',
    'https://accounts.google.com:443/ServiceLogin',
    'http://accounts.youtube.com/accounts/SetSID',
  ]) assert.equal(isSignInDocument(url), true, url);
  for (const url of [
    'https://www.google.com/', 'https://www.youtube.com/', 'https://myaccount.google.com/', 'https://accounts.google.co.uk/',
    'https://evil.accounts.google.com/', 'https://accounts.google.com.attacker.test/', 'https://accounts.google.com@attacker.test/',
    'https://attacker.test/?next=https://accounts.google.com/', 'file:///C:/accounts.google.com', 'about:blank', 'not a url', '',
  ]) assert.equal(isSignInDocument(url), false, url);
});

test('a test host list replaces the Google hosts only when passed explicitly', () => {
  const hosts = new Set(['cdn.localhost']);
  assert.equal(isSignInDocument('http://cdn.localhost:8080/signin.html', hosts), true);
  assert.equal(isSignInDocument('https://accounts.google.com/', hosts), false);
});

test('sign-in documents get the runtime identity; everything else keeps the plain one', () => {
  assert.equal(identityFor('https://accounts.google.com/v3/signin/identifier', PLAIN, RUNTIME), RUNTIME);
  assert.equal(identityFor('https://accounts.youtube.com/accounts/SetSID', PLAIN, RUNTIME), RUNTIME);
  assert.equal(identityFor('https://www.youtube.com/', PLAIN, RUNTIME), PLAIN);
  assert.equal(identityFor('https://bank.example/', PLAIN, RUNTIME), PLAIN);
  // Not recorded (or an unrecognized runtime shape left unchanged): nothing switches.
  assert.equal(identityFor('https://accounts.google.com/', PLAIN, undefined), PLAIN);
  assert.equal(identityFor('https://accounts.google.com/', PLAIN, PLAIN), PLAIN);
});
