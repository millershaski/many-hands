import test from 'node:test';
import assert from 'node:assert/strict';
import { TASK_FILTERS, assignChoices, canCheckOff, canOpenAssign, emptyTaskText, filterTaskRows, statusChoices, statusWhenChecked, taskStatusButton } from '../src/lib/task-list.js';
import { TASK_STATUS } from '../src/assistant/plan.js';
import { PROJECT_ICONS, isProjectIcon, projectLook } from '../src/lib/project-look.js';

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
test("the task's owners can tick off a task nobody holds", () => {
  for (const uid of ['maker', 'owner']) assert.equal(canCheckOff(task({ assigneeId: null }), ctxFor(uid)), true, uid);
});
test('other members cannot tick off a task nobody holds', () => {
  assert.equal(canCheckOff(task({ assigneeId: null }), ctxFor('stranger')), false);
});
test('ticking marks a task done, and unticking puts it back to To do', () => {
  assert.equal(statusWhenChecked(true), 'done');
  assert.equal(statusWhenChecked(false), 'todo');
});
test('the status window offers To do, Doing and Done, in that order, marking the current one', () => {
  assert.deepEqual(statusChoices({ status: 'doing' }, TASK_STATUS), [
    { status: 'todo', label: 'To do', current: false },
    { status: 'doing', label: 'Doing', current: true },
    { status: 'done', label: 'Done', current: false },
  ]);
});
test('an unfinished task offers Mark Complete, which marks it done', () => {
  assert.deepEqual(taskStatusButton({ status: 'todo' }), { label: 'Mark Complete', status: 'done' });
  assert.deepEqual(taskStatusButton({ status: 'doing' }), { label: 'Mark Complete', status: 'done' });
});
test('a done task shows Completed, and pressing it puts the task back to To do', () => {
  assert.deepEqual(taskStatusButton({ status: 'done' }), { label: 'Completed', status: 'todo' });
});

// ---- project tiles ----
test('an active project has a green clipboard tile', () => {
  assert.deepEqual(projectLook({ status: 'active' }), { tone: 'project', icon: 'clipboard' });
});
test('a completed project has a green check tile', () => {
  assert.deepEqual(projectLook({ status: 'completed' }), { tone: 'covered', icon: 'check' });
});
test('a picked icon replaces the automatic one, and the color still shows whether it is completed', () => {
  assert.deepEqual(projectLook({ status: 'active', icon: 'heart' }), { tone: 'project', icon: 'heart' });
  assert.deepEqual(projectLook({ status: 'completed', icon: 'star' }), { tone: 'covered', icon: 'star' });
});
test('with check off, a completed project keeps its icon, still green', () => {
  assert.deepEqual(projectLook({ status: 'completed' }, { check: false }), { tone: 'covered', icon: 'clipboard' });
  assert.deepEqual(projectLook({ status: 'completed', icon: 'star' }, { check: false }), { tone: 'covered', icon: 'star' });
  assert.deepEqual(projectLook({ status: 'active' }, { check: false }), { tone: 'project', icon: 'clipboard' });
});
test('an unknown or missing icon falls back to the automatic one', () => {
  assert.deepEqual(projectLook({ status: 'active', icon: 'rocket' }), { tone: 'project', icon: 'clipboard' });
  assert.deepEqual(projectLook({ status: 'active', icon: null }), { tone: 'project', icon: 'clipboard' });
});
test('there are 16 icons to pick from, each with a name and a unique key', () => {
  assert.equal(PROJECT_ICONS.length, 16);
  assert.equal(new Set(PROJECT_ICONS.map((i) => i.key)).size, 16);
  for (const icon of PROJECT_ICONS) assert.ok(icon.label, icon.key);
  assert.equal(isProjectIcon('heart'), true);
  assert.equal(isProjectIcon('check'), false);
  assert.equal(isProjectIcon(undefined), false);
});
test('the database rules accept exactly the icons the picker offers', async () => {
  const { readFileSync } = await import('node:fs');
  const rules = readFileSync('firestore.rules', 'utf8');
  const list = rules.match(/incoming\(\)\.icon in \[([^\]]*)\]/)[1];
  const allowed = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(allowed, PROJECT_ICONS.map((i) => i.key));
});

// ---- the assign window ----
const people = [{ id: 'hal' }, { id: 'maker' }, { id: 'owner' }, { id: 'stranger' }];
const ids = (list) => list.map((m) => m.id);
test('anyone can assign a task nobody holds to themselves', () => {
  assert.equal(assignChoices(task({ assigneeId: null }), ctxFor('stranger'), people).me, true);
});
test('other members can only take it themselves, not hand it to someone else', () => {
  assert.deepEqual(assignChoices(task({ assigneeId: null }), ctxFor('stranger'), people).others, []);
});
test('whoever set up the task, or its project, can hand it to anyone else', () => {
  assert.deepEqual(ids(assignChoices(task({ assigneeId: null }), ctxFor('maker'), people).others), ['hal', 'owner', 'stranger']);
  assert.deepEqual(ids(assignChoices(task({ assigneeId: null }), ctxFor('owner'), people).others), ['hal', 'maker', 'stranger']);
});
test('a task someone holds cannot be taken with Assign to me', () => {
  assert.equal(assignChoices(task(), ctxFor('stranger'), people).me, false);
});
test('a task nobody holds cannot be made unassigned', () => {
  assert.equal(assignChoices(task({ assigneeId: null }), ctxFor('maker'), people).unassign, false);
});
test('on a held task, whoever may change it can reassign it, take it, or unassign it', () => {
  const choices = assignChoices(task({ assigneeId: 'hal' }), ctxFor('maker'), people);
  assert.equal(choices.me, true);
  assert.equal(choices.unassign, true);
  assert.deepEqual(ids(choices.others), ['owner', 'stranger']);
});
test('whoever holds a task can only give it up, not hand it to someone else', () => {
  const choices = assignChoices(task({ assigneeId: 'hal' }), ctxFor('hal'), people);
  assert.deepEqual(choices, { me: false, others: [], unassign: true });
  assert.equal(canOpenAssign(choices), true);
});
test('other members have nothing to do on a held task, so the window does not open for them', () => {
  const choices = assignChoices(task({ assigneeId: 'hal' }), ctxFor('stranger'), people);
  assert.deepEqual(choices, { me: false, others: [], unassign: false });
  assert.equal(canOpenAssign(choices), false);
});
test('the window opens whenever there is something to choose', () => {
  assert.equal(canOpenAssign(assignChoices(task({ assigneeId: null }), ctxFor('stranger'), people)), true);
  assert.equal(canOpenAssign(assignChoices(task({ assigneeId: 'hal' }), ctxFor('maker'), people)), true);
});
