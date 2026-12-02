import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECT_SECTIONS, readSectionOpen, saveSectionOpen, sectionKey, sectionOpenFromSaved } from '../src/lib/section-choice.js';

const fakeStorage = (initial = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
  };
};
const blocked = () => { throw new Error('SecurityError'); };

test('the dashboard, Subprojects and Tasks can each be collapsed', () => {
  assert.deepEqual(PROJECT_SECTIONS, ['dashboard', 'subprojects', 'tasks']);
});
test('every section is open when nothing has been chosen', () => {
  for (const section of PROJECT_SECTIONS) assert.equal(readSectionOpen(section, () => fakeStorage()), true, section);
});
test('a section stays collapsed once the user collapses it', () => {
  const storage = fakeStorage();
  saveSectionOpen('tasks', false, () => storage);
  assert.equal(storage.data[sectionKey('tasks')], 'collapsed');
  assert.equal(readSectionOpen('tasks', () => storage), false);
});
test('each section is remembered on its own', () => {
  const storage = fakeStorage();
  saveSectionOpen('subprojects', false, () => storage);
  assert.equal(readSectionOpen('subprojects', () => storage), false);
  assert.equal(readSectionOpen('tasks', () => storage), true);
  assert.equal(readSectionOpen('dashboard', () => storage), true);
});
test('opening it again is remembered too', () => {
  const storage = fakeStorage({ [sectionKey('dashboard')]: 'collapsed' });
  saveSectionOpen('dashboard', true, () => storage);
  assert.equal(readSectionOpen('dashboard', () => storage), true);
});
test('the dashboard keeps the choice it saved before', () => {
  assert.equal(sectionKey('dashboard'), 'action-dashboard');
});
test('anything other than "collapsed" saved means open', () => {
  for (const value of [null, undefined, '', 'open', 'Collapsed', 'false']) {
    assert.equal(sectionOpenFromSaved(value), true, String(value));
  }
});
test('blocked storage means open, and saving there does not throw', () => {
  assert.equal(readSectionOpen('tasks', blocked), true);
  assert.doesNotThrow(() => saveSectionOpen('tasks', false, blocked));
});
