import test from 'node:test';
import assert from 'node:assert/strict';
import { taskHealth, groupTasks } from '../src/lib/health.js';

const tasks = (assigned, unassigned) => [
  ...Array(assigned).fill({ assigneeId: 'a', status: 'todo' }),
  ...Array(unassigned).fill({ assigneeId: null, status: 'todo' }),
];

test('Orphaned when there are no tasks', () => {
  assert.equal(taskHealth([]).label, 'Orphaned');
});
test('Covered when every task has an assignee', () => {
  assert.equal(taskHealth(tasks(3, 0)).label, 'Covered');
});
test('Thin when some are unassigned', () => {
  assert.equal(taskHealth(tasks(3, 1)).label, 'Thin');
  assert.equal(taskHealth(tasks(2, 2)).label, 'Thin');
});
test('At risk when most are unassigned', () => {
  assert.equal(taskHealth(tasks(1, 2)).label, 'At risk');
  assert.equal(taskHealth(tasks(0, 2)).label, 'At risk');
});
test('groups unclaimed first, then by status', () => {
  const g = groupTasks([
    { assigneeId: null, status: 'doing' },
    { assigneeId: 'a', status: 'todo' },
    { assigneeId: 'a', status: 'doing' },
    { assigneeId: 'a', status: 'done' },
  ]);
  assert.deepEqual([g.unclaimed.length, g.todo.length, g.doing.length, g.done.length], [1, 1, 1, 1]);
});
test('healthSentence describes each label', async () => {
  const { healthSentence } = await import('../src/lib/health.js');
  assert.equal(healthSentence(taskHealth([])), 'No tasks yet. Add the first one.');
  assert.equal(healthSentence(taskHealth(tasks(2, 0))), 'Every task has someone.');
  assert.equal(healthSentence(taskHealth(tasks(1, 1))), 'Half the tasks have someone. 1 still needs a person.');
  assert.equal(healthSentence(taskHealth(tasks(0, 3))), 'Most tasks need someone. 3 still need a person.');
});
