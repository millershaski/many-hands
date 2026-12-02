import test from 'node:test';
import assert from 'node:assert/strict';
import { START_PATH, navLinks } from '../src/lib/nav.js';

const paths = (links) => links.map((link) => link.to);

test('the menu shows Home, Projects and Calendar, in that order', () => {
  assert.deepEqual(navLinks(false).map(({ to, label }) => [to, label]), [
    ['/me', 'Home'],
    ['/projects', 'Projects'],
    ['/calendar', 'Calendar'],
  ]);
});
test('admins also get Admin, at the end', () => {
  assert.deepEqual(paths(navLinks(true)), ['/me', '/projects', '/calendar', '/admin']);
});
test('Issues, Members, Messages and Chat are not in the menu, for anyone', () => {
  for (const isAdmin of [false, true]) {
    for (const path of ['/issues', '/members', '/messages', '/chat']) {
      assert.equal(paths(navLinks(isAdmin)).includes(path), false, `${path} (admin: ${isAdmin})`);
    }
  }
});
test('Home opens your account page for now', () => {
  assert.equal(navLinks(false)[0].to, '/me');
});
test('the app starts on your account page, where Home goes', () => {
  assert.equal(START_PATH, '/me');
  assert.equal(navLinks(false)[0].to, START_PATH);
});
test('no menu link only matches its path exactly, so each stays highlighted on the pages under it', () => {
  assert.deepEqual(navLinks(true).filter((link) => link.end), []);
});
