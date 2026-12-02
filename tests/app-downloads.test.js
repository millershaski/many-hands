import test from 'node:test';
import assert from 'node:assert/strict';
import { APP_FILES, APP_USER_AGENT, appDownloadLinks, isInApp } from '../src/lib/app-downloads.js';

const base = 'https://github.com/millershaski/many-hands/releases/latest/download';
const browser = 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36';

test('the buttons download the APK and the IPA from the latest release', () => {
  assert.deepEqual(appDownloadLinks(base, browser), {
    android: `${base}/Action.apk`,
    ios: `${base}/Action.ipa`,
  });
  assert.deepEqual(APP_FILES, { android: 'Action.apk', ios: 'Action.ipa' });
});
test('a trailing slash on the address is fine', () => {
  assert.equal(appDownloadLinks(`${base}/`, browser).android, `${base}/Action.apk`);
});
test('no buttons without a download address (running locally)', () => {
  assert.equal(appDownloadLinks(undefined, browser), null);
  assert.equal(appDownloadLinks('  ', browser), null);
});
test('no buttons inside the app itself', () => {
  assert.equal(appDownloadLinks(base, `${browser} ${APP_USER_AGENT}`), null);
});
test('the app is recognized by its user agent', () => {
  assert.equal(isInApp(`${browser} ActionApp`), true);
  assert.equal(isInApp(browser), false);
  assert.equal(isInApp(undefined), false);
});
test('the app and the website agree on the user agent tag', async () => {
  const { readFileSync } = await import('node:fs');
  const dart = readFileSync('mobile/lib/links.dart', 'utf8');
  assert.match(dart, new RegExp(`appUserAgentTag = '${APP_USER_AGENT}'`));
});
