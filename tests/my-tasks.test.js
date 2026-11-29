import test from 'node:test';
import assert from 'node:assert/strict';
import { assignedSummary, tasksAssignedTo } from '../src/lib/my-tasks.js';

const now = new Date(2026, 10, 29, 12); // Nov 29, 2026, local time
const task = (id, extra = {}) => ({ id, projectId: 'p1', parentId: null, assigneeId: 'me', status: 'todo', ...extra });
const ids = (list) => list.map((t) => t.id);

// ---- which tasks show ----
test('shows the unfinished tasks and subtasks assigned to me, from any project', () => {
  const tasks = [task('a'), task('b', { status: 'doing', projectId: 'p2' }), task('sub', { parentId: 'a' })];
  assert.deepEqual(ids(tasksAssignedTo('me', tasks)), ['a', 'b', 'sub']);
});
test("leaves out other people's tasks and unclaimed tasks", () => {
  const tasks = [task('a'), task('b', { assigneeId: 'bob' }), task('c', { assigneeId: null })];
  assert.deepEqual(ids(tasksAssignedTo('me', tasks)), ['a']);
});
test('leaves out tasks I finished', () => {
  const tasks = [task('a'), task('b', { status: 'done' })];
  assert.deepEqual(ids(tasksAssignedTo('me', tasks)), ['a']);
});
test('soonest due first, with undated tasks last in their original order', () => {
  const tasks = [
    task('none1'),
    task('later', { dueDate: '2026-12-10' }),
    task('none2'),
    task('sooner', { dueDate: '2026-12-01' }),
  ];
  assert.deepEqual(ids(tasksAssignedTo('me', tasks)), ['sooner', 'later', 'none1', 'none2']);
});
test('does not reorder the list it was given', () => {
  const tasks = [task('later', { dueDate: '2026-12-10' }), task('sooner', { dueDate: '2026-12-01' })];
  tasksAssignedTo('me', tasks);
  assert.deepEqual(ids(tasks), ['later', 'sooner']);
});
test('nothing assigned gives an empty list', () => {
  assert.deepEqual(tasksAssignedTo('me', []), []);
  assert.deepEqual(tasksAssignedTo('me', [task('a', { assigneeId: 'bob' })]), []);
});

// ---- the line under the heading ----
test('with nothing assigned, says so', () => {
  assert.equal(assignedSummary([], now), 'Nothing is assigned to you right now.');
});
test('counts the tasks', () => {
  assert.equal(assignedSummary([task('a')], now), '1 on your plate. Soonest due first.');
  assert.equal(assignedSummary([task('a'), task('b', { dueDate: '2026-12-01' })], now), '2 on your plate. Soonest due first.');
});
test('mentions overdue tasks, and only when there are some', () => {
  const tasks = [task('a', { dueDate: '2026-11-20' }), task('b', { dueDate: '2026-11-28' }), task('c', { dueDate: '2026-11-29' })];
  assert.equal(assignedSummary(tasks, now), '3 on your plate, 2 overdue. Soonest due first.');
});
