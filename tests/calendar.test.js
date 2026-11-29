import test from 'node:test';
import assert from 'node:assert/strict';
import { dueEntries } from '../src/lib/calendar.js';

const projects = [{ id: 'p1', name: 'Food drive' }];
const task = (id, extra = {}) => ({ id, projectId: 'p1', parentId: null, title: id, status: 'todo', ...extra });

test('dated tasks and subtasks are grouped by their due day', () => {
  const tasks = [
    task('a', { dueDate: '2026-12-01' }),
    task('sub', { parentId: 'a', dueDate: '2026-12-01' }),
    task('b', { dueDate: '2026-12-05' }),
  ];
  const { byDay } = dueEntries(tasks, projects);
  assert.deepEqual([...byDay.keys()], ['2026-12-01', '2026-12-05']);
  assert.deepEqual(byDay.get('2026-12-01').map((e) => e.item.id), ['a', 'sub']);
});
test('each entry knows its project and where it opens', () => {
  const { byDay } = dueEntries([task('a', { dueDate: '2026-12-01' })], projects);
  const [entry] = byDay.get('2026-12-01');
  assert.equal(entry.project.name, 'Food drive');
  assert.equal(entry.to, '/projects/p1/tasks/a');
});
test('undated tasks are counted, not shown', () => {
  const { byDay, undated } = dueEntries([task('a'), task('b', { dueDate: null }), task('c', { dueDate: '2026-12-01' })], projects);
  assert.equal(undated, 2);
  assert.equal(byDay.size, 1);
});
test('nothing dated gives an empty calendar', () => {
  const { byDay, undated } = dueEntries([], projects);
  assert.equal(byDay.size, 0);
  assert.equal(undated, 0);
});
