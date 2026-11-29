import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEDULE_LABEL, projectSchedule, scheduleSentence } from '../src/lib/schedule.js';

const now = new Date(2026, 10, 29, 12); // Nov 29, 2026, local time
const project = (dueDate = null) => ({ id: 'p1', dueDate });
const task = (dueDate, status = 'todo') => ({ dueDate, status });
const status = (p, tasks) => projectSchedule(p, tasks, now).status;
const fmt = (day) => `[${day}]`;

test('the three schedule labels', () => {
  assert.deepEqual(SCHEDULE_LABEL, { on: 'On schedule', behind: 'Behind schedule', overdue: 'Overdue' });
});

// ---- no project due date ----
test('a project with no due date is on schedule, even with undated tasks', () => {
  assert.equal(status(project(), [task(null), task('2026-12-01')]), 'on');
  assert.equal(status(project(), []), 'on');
});
test('with no project due date, every task counts as in time', () => {
  const s = projectSchedule(project(), [task(null), task('2026-12-01')], now);
  assert.equal(s.inTime, 2);
  assert.equal(s.total, 2);
});

// ---- on schedule ----
test('on schedule when every task is due on or before the project', () => {
  assert.equal(status(project('2026-12-10'), [task('2026-12-01'), task('2026-12-10')]), 'on');
});
test('a project with a due date and no tasks yet is on schedule', () => {
  assert.equal(status(project('2026-12-10'), []), 'on');
});

// ---- behind schedule ----
test('behind schedule when any task has no due date', () => {
  assert.equal(status(project('2026-12-10'), [task('2026-12-01'), task(null)]), 'behind');
  assert.equal(status(project('2026-12-10'), [task(undefined)]), 'behind');
});
test('behind schedule when any task is due after the project', () => {
  assert.equal(status(project('2026-12-10'), [task('2026-12-11')]), 'behind');
});

// ---- overdue ----
test('overdue when the due date has passed and some tasks are unfinished', () => {
  assert.equal(status(project('2026-11-28'), [task('2026-11-20', 'done'), task('2026-11-20', 'doing')]), 'overdue');
});
test('overdue wins over behind schedule', () => {
  assert.equal(status(project('2026-11-28'), [task(null)]), 'overdue');
});
test('not overdue when every task is finished, even after the due date', () => {
  assert.equal(status(project('2026-11-28'), [task('2026-11-20', 'done')]), 'on');
  assert.equal(status(project('2026-11-28'), [task(null, 'done')]), 'behind');
});
test('not overdue on the due date itself', () => {
  assert.equal(status(project('2026-11-29'), [task('2026-11-29')]), 'on');
});
test('not overdue when there are no tasks, even after the due date', () => {
  assert.equal(status(project('2026-11-01'), []), 'on');
});

// ---- the numbers ----
test('counts tasks in time, undated, late and unfinished', () => {
  const s = projectSchedule(project('2026-12-10'), [task('2026-12-01', 'done'), task('2026-12-20'), task(null), task('2026-12-10')], now);
  assert.deepEqual(
    { total: s.total, inTime: s.inTime, undated: s.undated, late: s.late, unfinished: s.unfinished, due: s.due, label: s.label },
    { total: 4, inTime: 2, undated: 1, late: 1, unfinished: 3, due: '2026-12-10', label: 'Behind schedule' },
  );
});

// ---- the sentence ----
const sentence = (p, tasks) => scheduleSentence(projectSchedule(p, tasks, now), fmt);
test('sentences for overdue projects', () => {
  assert.equal(sentence(project('2026-11-28'), [task('2026-11-20')]), 'Was due [2026-11-28]. 1 task is unfinished.');
  assert.equal(sentence(project('2026-11-28'), [task(null), task(null)]), 'Was due [2026-11-28]. 2 tasks are unfinished.');
});
test('sentences for projects behind schedule', () => {
  assert.equal(sentence(project('2026-12-10'), [task(null)]), '1 task has no due date.');
  assert.equal(sentence(project('2026-12-10'), [task('2026-12-20'), task('2026-12-21')]), '2 tasks are due after the project.');
  assert.equal(sentence(project('2026-12-10'), [task(null), task(null), task('2026-12-20')]), '2 tasks have no due date and 1 task is due after the project.');
});
test('sentences for projects on schedule', () => {
  assert.equal(sentence(project('2026-12-10'), [task('2026-12-01')]), 'Every task is due by [2026-12-10].');
  assert.equal(sentence(project('2026-12-10'), []), 'Due [2026-12-10].');
  assert.equal(sentence(project(), [task(null)]), 'No due date.');
});
