import test from 'node:test';
import assert from 'node:assert/strict';
import { SIDE_PANE_MAX, isPinned, pinnedProjects, syncSidePane, togglePin } from '../src/lib/side-pane.js';

const projects = (...ids) => ids.map((id) => ({ id, name: id }));
const names = (list) => list.map((p) => p.id);
// Project ids p1, p2, … pN.
const many = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const full = () => ({ pinned: many(20), seen: many(20) });

test('Quick Access holds up to 20 projects', () => {
  assert.equal(SIDE_PANE_MAX, 20);
});

// ---- adding new projects automatically ----
test('the first time, the oldest projects fill Quick Access, up to 20', () => {
  const synced = syncSidePane(null, projects(...many(23)));
  assert.deepEqual(synced.pinned, many(20));
  assert.deepEqual(synced.seen, many(23));
  assert.equal(synced.changed, true);
});
test('fewer than 20 projects all go in', () => {
  assert.deepEqual(syncSidePane(null, projects('a', 'b', 'c', 'd', 'e', 'f', 'g')).pinned, ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
});
test('a new project is added while there is room', () => {
  const synced = syncSidePane({ pinned: ['a'], seen: ['a'] }, projects('a', 'b'));
  assert.deepEqual(synced.pinned, ['a', 'b']);
  assert.equal(synced.changed, true);
});
test('a new project is not added once Quick Access has 20', () => {
  const synced = syncSidePane(full(), projects(...many(21)));
  assert.deepEqual(synced.pinned, many(20));
  assert.deepEqual(synced.seen, many(21));
});
test('a project only gets added automatically once, so a removed one stays removed', () => {
  const synced = syncSidePane({ pinned: [], seen: ['a'] }, projects('a'));
  assert.deepEqual(synced.pinned, []);
  assert.equal(synced.changed, false);
});
test('a project that was skipped while full is not added later when a place frees up', () => {
  const saved = { pinned: ['a', 'b', 'c', 'd'], seen: ['a', 'b', 'c', 'd', 'e', 'f'] };
  assert.deepEqual(syncSidePane(saved, projects('a', 'b', 'c', 'd', 'e', 'f')).pinned, ['a', 'b', 'c', 'd']);
});
test('a deleted project leaves Quick Access, freeing its place for the next new project', () => {
  const left = many(20).filter((id) => id !== 'p2');
  const synced = syncSidePane(full(), projects(...left, 'new'));
  assert.deepEqual(synced.pinned, [...left, 'new']);
});
test('nothing to save when nothing changed', () => {
  const saved = { pinned: ['a'], seen: ['a'] };
  assert.equal(syncSidePane(saved, projects('a')).changed, false);
});
test('bad saved data is ignored rather than crashing', () => {
  const synced = syncSidePane({ pinned: 'oops', seen: [1, 'a'] }, projects('a', 'b'));
  assert.deepEqual(synced.pinned, ['b']);
});

// ---- showing ----
test('the side pane shows the pinned projects in their saved order', () => {
  const all = projects('a', 'b', 'c');
  assert.deepEqual(names(pinnedProjects({ pinned: ['c', 'a'] }, all)), ['c', 'a']);
});
test('a pinned project that no longer exists is skipped', () => {
  assert.deepEqual(names(pinnedProjects({ pinned: ['gone', 'a'] }, projects('a'))), ['a']);
});
test('nothing saved yet shows nothing', () => {
  assert.deepEqual(pinnedProjects(null, projects('a')), []);
  assert.equal(isPinned(null, 'a'), false);
});
test('isPinned tells whether a project is in the side pane', () => {
  assert.equal(isPinned({ pinned: ['a'] }, 'a'), true);
  assert.equal(isPinned({ pinned: ['a'] }, 'b'), false);
});

// ---- the add / remove button ----
test('removing a project takes it out of the side pane', () => {
  assert.deepEqual(togglePin({ pinned: ['a', 'b'], seen: ['a', 'b'] }, 'a'), { next: { pinned: ['b'], seen: ['a', 'b'] } });
});
test('adding a project puts it at the end of the side pane', () => {
  assert.deepEqual(togglePin({ pinned: ['a'], seen: ['a', 'b'] }, 'b'), { next: { pinned: ['a', 'b'], seen: ['a', 'b'] } });
});
test('adding a project also marks it as seen, so it is never added twice', () => {
  assert.deepEqual(togglePin(null, 'a'), { next: { pinned: ['a'], seen: ['a'] } });
});
test('a 20th project can be added, but not a 21st', () => {
  const nineteen = { pinned: many(19), seen: many(19) };
  assert.deepEqual(togglePin(nineteen, 'p20').next.pinned, many(20));
  assert.deepEqual(togglePin(full(), 'p21'), { error: 'Quick Access already has 20 projects. Remove one first.' });
});
test('a full Quick Access can still have a project removed', () => {
  assert.deepEqual(togglePin(full(), 'p3').next.pinned, many(20).filter((id) => id !== 'p3'));
});
