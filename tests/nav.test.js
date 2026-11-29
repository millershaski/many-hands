import test from 'node:test';
import assert from 'node:assert/strict';
import { navLinks } from '../src/lib/nav.js';

const paths = (links) => links.map((link) => link.to);

test('the menu shows Home, Projects and Calendar, in that order', () => {
  assert.deepEqual(navLinks(false).map(({ to, label }) => [to, label]), [
    ['/', 'Home'],
    ['/projects', 'Projects'],
    ['/calendar', 'Calendar'],
  ]);
});
test('admins also get Admin, at the end', () => {
  assert.deepEqual(paths(navLinks(true)), ['/', '/projects', '/calendar', '/admin']);
});
test('Issues, Members, Messages, Chat and Me are not in the menu, for anyone', () => {
  for (const isAdmin of [false, true]) {
    for (const path of ['/issues', '/members', '/messages', '/chat', '/me']) {
      assert.equal(paths(navLinks(isAdmin)).includes(path), false, `${path} (admin: ${isAdmin})`);
    }
  }
});
test('only Home matches its path exactly, so it is not highlighted on every page', () => {
  assert.deepEqual(navLinks(true).filter((link) => link.end).map((link) => link.to), ['/']);
});
