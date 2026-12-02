import test from 'node:test';
import assert from 'node:assert/strict';

// ---- the project dashboard ----
test('completionStats counts unfinished, finished and total tasks', async () => {
  const { completionStats } = await import('../src/lib/health.js');
  const list = [{ status: 'todo' }, { status: 'doing' }, { status: 'done' }, { status: 'done' }];
  assert.deepEqual(completionStats(list), { unfinished: 2, finished: 2, total: 4, percent: 50 });
});
test('In Progress counts as unfinished; only Done counts as finished', async () => {
  const { completionStats } = await import('../src/lib/health.js');
  assert.deepEqual(completionStats([{ status: 'doing' }]), { unfinished: 1, finished: 0, total: 1, percent: 0 });
});
test('the percentage is rounded to a whole number', async () => {
  const { completionStats } = await import('../src/lib/health.js');
  assert.equal(completionStats([{ status: 'done' }, { status: 'todo' }, { status: 'todo' }]).percent, 33);
  assert.equal(completionStats([{ status: 'done' }, { status: 'done' }, { status: 'todo' }]).percent, 67);
});
test('a project with every task finished is 100%, and one with no tasks is 0%', async () => {
  const { completionStats } = await import('../src/lib/health.js');
  assert.equal(completionStats([{ status: 'done' }, { status: 'done' }]).percent, 100);
  assert.deepEqual(completionStats([]), { unfinished: 0, finished: 0, total: 0, percent: 0 });
});

// ---- what the dashboard counts ----
test('the dashboard counts main tasks and subprojects alike, as items', async () => {
  const { dashboardItems } = await import('../src/lib/health.js');
  const tasks = [{ status: 'doing', dueDate: '2026-12-01' }, { status: 'done' }];
  const subprojects = [{ status: 'active', dueDate: '2026-12-05' }, { status: 'completed', dueDate: null }];
  assert.deepEqual(dashboardItems(tasks, subprojects), [
    { status: 'doing', dueDate: '2026-12-01' },
    { status: 'done', dueDate: null },
    { status: 'todo', dueDate: '2026-12-05' },
    { status: 'done', dueDate: null },
  ]);
});
test('a completed subproject counts as finished, and an open one as unfinished', async () => {
  const { completionStats, dashboardItems } = await import('../src/lib/health.js');
  const items = dashboardItems([{ status: 'todo' }], [{ status: 'completed' }, { status: 'active' }]);
  assert.deepEqual(completionStats(items), { unfinished: 2, finished: 1, total: 3, percent: 33 });
});
test("subprojects count toward the project's schedule like tasks", async () => {
  const { dashboardItems } = await import('../src/lib/health.js');
  const { projectSchedule } = await import('../src/lib/schedule.js');
  const now = new Date(2026, 10, 29, 12);
  const project = { dueDate: '2026-12-10' };
  // A subproject due after the project, or with no due date, puts it behind schedule.
  assert.equal(projectSchedule(project, dashboardItems([], [{ status: 'active', dueDate: '2026-12-20' }]), now).status, 'behind');
  assert.equal(projectSchedule(project, dashboardItems([], [{ status: 'active' }]), now).status, 'behind');
  assert.equal(projectSchedule(project, dashboardItems([], [{ status: 'active', dueDate: '2026-12-01' }]), now).status, 'on');
  // Past the due date, an open subproject makes it overdue; a completed one doesn't.
  const past = { dueDate: '2026-11-20' };
  assert.equal(projectSchedule(past, dashboardItems([], [{ status: 'active', dueDate: '2026-11-10' }]), now).status, 'overdue');
  assert.equal(projectSchedule(past, dashboardItems([], [{ status: 'completed', dueDate: '2026-11-10' }]), now).status, 'on');
});
