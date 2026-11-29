import test from 'node:test';
import assert from 'node:assert/strict';
import { SIDE_PANE_MAX, isPinned, pinnedProjects, syncSidePane, togglePin } from '../src/lib/side-pane.js';

const projects = (...ids) => ids.map((id) => ({ id, name: id }));
const names = (list) => list.map((p) => p.id);

test('the side pane holds up to 5 projects', () => {
  assert.equal(SIDE_PANE_MAX, 5);
});

// ---- adding new projects automatically ----
test('the first time, the oldest projects fill the side pane, up to 5', () => {
  const synced = syncSidePane(null, projects('a', 'b', 'c', 'd', 'e', 'f', 'g'));
  assert.deepEqual(synced.pinned, ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(synced.seen, ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  assert.equal(synced.changed, true);
});
test('a new project is added while there is room', () => {
  const synced = syncSidePane({ pinned: ['a'], seen: ['a'] }, projects('a', 'b'));
  assert.deepEqual(synced.pinned, ['a', 'b']);
  assert.equal(synced.changed, true);
});
test('a new project is not added once the side pane has 5', () => {
  const saved = { pinned: ['a', 'b', 'c', 'd', 'e'], seen: ['a', 'b', 'c', 'd', 'e'] };
  const synced = syncSidePane(saved, projects('a', 'b', 'c', 'd', 'e', 'f'));
  assert.deepEqual(synced.pinned, ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(synced.seen, ['a', 'b', 'c', 'd', 'e', 'f']);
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
test('a deleted project leaves the side pane, freeing its place for the next new project', () => {
  const saved = { pinned: ['a', 'b', 'c', 'd', 'e'], seen: ['a', 'b', 'c', 'd', 'e'] };
  const synced = syncSidePane(saved, projects('a', 'c', 'd', 'e', 'new'));
  assert.deepEqual(synced.pinned, ['a', 'c', 'd', 'e', 'new']);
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
test('a sixth project cannot be added', () => {
  const full = { pinned: ['a', 'b', 'c', 'd', 'e'], seen: ['a', 'b', 'c', 'd', 'e', 'f'] };
  assert.deepEqual(togglePin(full, 'f'), { error: 'The side pane already has 5 projects. Remove one first.' });
});
test('a full side pane can still have a project removed', () => {
  const full = { pinned: ['a', 'b', 'c', 'd', 'e'], seen: ['a', 'b', 'c', 'd', 'e'] };
  assert.deepEqual(togglePin(full, 'c').next.pinned, ['a', 'b', 'd', 'e']);
});
