import test from 'node:test';
import assert from 'node:assert/strict';

// ---- the project dashboard ----
test('completionStats counts unfinished, finished and total tasks', async () => {
  const { completionStats } = await import('../src/lib/health.js');
  const list = [{ status: 'todo' }, { status: 'doing' }, { status: 'done' }, { status: 'done' }];
  assert.deepEqual(completionStats(list), { unfinished: 2, finished: 2, total: 4, percent: 50 });
});
test('Doing counts as unfinished; only Done counts as finished', async () => {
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
