import test from 'node:test';
import assert from 'node:assert/strict';
import { TASK_FILTERS, canCheckOff, emptyTaskText, filterTaskRows, statusWhenChecked } from '../src/lib/task-list.js';
import { projectCountLabel, projectLook } from '../src/lib/project-look.js';

const row = (id, status, depth = 0) => ({ item: { id, status }, depth });
const rows = [row('a', 'todo'), row('a1', 'done', 1), row('a1x', 'doing', 2), row('b', 'done')];
const shown = (list) => list.map(({ item, depth }) => [item.id, depth]);

// ---- task list tabs ----
test('the tabs are All, To do and Done', () => {
  assert.deepEqual(TASK_FILTERS, { all: 'All', open: 'To do', done: 'Done' });
});
test('All shows every task with subtasks indented', () => {
  assert.deepEqual(shown(filterTaskRows(rows)), [['a', 0], ['a1', 1], ['a1x', 2], ['b', 0]]);
  assert.deepEqual(shown(filterTaskRows(rows, 'all')), [['a', 0], ['a1', 1], ['a1x', 2], ['b', 0]]);
});
test('To do shows everything not finished, To do and Doing alike, without indents', () => {
  assert.deepEqual(shown(filterTaskRows(rows, 'open')), [['a', 0], ['a1x', 0]]);
});
test('Done shows only finished tasks, without indents', () => {
  assert.deepEqual(shown(filterTaskRows(rows, 'done')), [['a1', 0], ['b', 0]]);
});
test('each tab has its own empty message', () => {
  assert.equal(emptyTaskText('all'), 'No tasks yet.');
  assert.equal(emptyTaskText('open'), 'Nothing left to do.');
  assert.equal(emptyTaskText('done'), 'Nothing finished yet.');
});

// ---- the checkbox ----
const ctxFor = (uid) => ({
  uid,
  taskById: new Map(),
  projectById: new Map([['p1', { id: 'p1', createdBy: 'owner' }]]),
});
const task = (extra = {}) => ({ id: 't', projectId: 'p1', parentId: null, createdBy: 'maker', assigneeId: 'hal', status: 'todo', ...extra });

test('the holder and the task\'s overseers can tick a held task off', () => {
  for (const uid of ['hal', 'maker', 'owner']) assert.equal(canCheckOff(task(), ctxFor(uid)), true, uid);
});
test('other members cannot tick a task off', () => {
  assert.equal(canCheckOff(task(), ctxFor('stranger')), false);
});
test('a task nobody holds cannot be ticked off, even by its creator', () => {
  assert.equal(canCheckOff(task({ assigneeId: null }), ctxFor('maker')), false);
});
test('ticking marks a task done, and unticking puts it back to To do', () => {
  assert.equal(statusWhenChecked(true), 'done');
  assert.equal(statusWhenChecked(false), 'todo');
});

// ---- project tiles ----
test('a completed project shows a green check, whatever its health', () => {
  assert.deepEqual(projectLook({ status: 'completed' }, 'At risk'), { tone: 'covered', icon: 'check' });
});
test('an active project\'s tile matches its health badge', () => {
  assert.deepEqual(projectLook({ status: 'active' }, 'Covered'), { tone: 'covered', icon: 'clipboard' });
  assert.deepEqual(projectLook({ status: 'active' }, 'Thin'), { tone: 'thin', icon: 'layers' });
  assert.deepEqual(projectLook({ status: 'active' }, 'At risk'), { tone: 'risk', icon: 'box' });
  assert.deepEqual(projectLook({ status: 'active' }, 'Orphaned'), { tone: 'orphan', icon: 'archive' });
});
test('an unknown health label falls back to Orphaned', () => {
  assert.deepEqual(projectLook({ status: 'active' }, 'Mystery'), { tone: 'orphan', icon: 'archive' });
});
test('the project count reads naturally', () => {
  assert.equal(projectCountLabel(0), '0 projects');
  assert.equal(projectCountLabel(1), '1 project');
  assert.equal(projectCountLabel(5), '5 projects');
});
