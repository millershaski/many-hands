import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STRESS_PEOPLE,
  STRESS_PROJECT_NAME,
  buildStressData,
  peopleOnTask,
  seededRandom,
  statusFromSubtasks,
  stressEmail,
} from '../src/lib/stress-data.js';

const now = new Date(2026, 10, 29, 12); // Nov 29, 2026, local time
const data = buildStressData({ now, seed: 42 });
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// ---- how much there is ----
test('there are at least 20 people, 60 tasks and 200 subtasks', () => {
  assert.ok(STRESS_PEOPLE.length >= 20);
  assert.ok(data.tasks.length >= 60);
  assert.ok(data.subtasks.length >= 200);
});
test('everyone has at least 10 subtasks, spread across at least 5 tasks', () => {
  STRESS_PEOPLE.forEach((name, p) => {
    const theirs = data.subtasks.filter((s) => s.assignee === p);
    assert.ok(theirs.length >= 10, name);
    assert.ok(new Set(theirs.map((s) => s.taskKey)).size >= 5, name);
  });
});
test('every task has subtasks', () => {
  for (const t of data.tasks) assert.ok(data.subtasks.some((s) => s.taskKey === t.key), t.title);
});

// ---- where it all goes ----
test('it all goes in one project named Stress Test Project, or its subprojects', () => {
  assert.equal(data.project.name, STRESS_PROJECT_NAME);
  assert.equal(STRESS_PROJECT_NAME, 'Stress Test Project');
  const places = new Set([data.project.key, ...data.subprojects.map((s) => s.key)]);
  for (const t of data.tasks) assert.ok(places.has(t.projectKey), t.title);
  assert.ok(data.tasks.some((t) => t.projectKey === data.project.key));
  for (const s of data.subprojects) assert.ok(data.tasks.some((t) => t.projectKey === s.key), s.name);
});
test('every subtask sits under a task that exists', () => {
  const keys = new Set(data.tasks.map((t) => t.key));
  for (const s of data.subtasks) assert.ok(keys.has(s.taskKey), s.title);
});
test('every key is unique', () => {
  const keys = [data.project.key, ...data.subprojects.map((s) => s.key)];
  assert.equal(new Set(keys).size, keys.length);
  const itemKeys = [...data.tasks, ...data.subtasks].map((t) => t.key);
  assert.equal(new Set(itemKeys).size, itemKeys.length);
});

// ---- what the database accepts ----
test('names, titles and descriptions fit the database limits', () => {
  for (const p of [data.project, ...data.subprojects]) {
    assert.ok(p.name.length >= 1 && p.name.length <= 80, p.name);
    assert.ok(p.description.length <= 2000);
  }
  for (const t of [...data.tasks, ...data.subtasks]) {
    assert.ok(t.title.length >= 1 && t.title.length <= 120, t.title);
    assert.ok(t.description.length <= 2000);
  }
  for (const name of STRESS_PEOPLE) assert.ok(name.length >= 1 && name.length <= 80);
});
test('statuses are To do, In Progress or Done, and due dates are days', () => {
  for (const t of [...data.tasks, ...data.subtasks]) {
    assert.ok(['todo', 'doing', 'done'].includes(t.status), t.title);
    assert.match(t.dueDate, ISO);
  }
  for (const p of [data.project, ...data.subprojects]) assert.match(p.dueDate, ISO);
});
test('a subtask nobody holds is still To do', () => {
  const free = data.subtasks.filter((s) => s.assignee === null);
  assert.ok(free.length > 0);
  for (const s of free) assert.equal(s.status, 'todo');
});
test('statuses are mixed, like a project in progress', () => {
  const statuses = new Set(data.subtasks.map((s) => s.status));
  assert.deepEqual([...statuses].sort(), ['doing', 'done', 'todo']);
});
test('every task is due before its project, and its subtasks are due by the task', () => {
  const dueOf = new Map([[data.project.key, data.project.dueDate], ...data.subprojects.map((s) => [s.key, s.dueDate])]);
  const taskDue = new Map(data.tasks.map((t) => [t.key, t.dueDate]));
  for (const t of data.tasks) assert.ok(t.dueDate < dueOf.get(t.projectKey), t.title);
  for (const s of data.subtasks) assert.ok(s.dueDate <= taskDue.get(s.taskKey), s.title);
  for (const s of data.subprojects) assert.ok(s.dueDate < data.project.dueDate, s.name);
});

// ---- the pieces ----
test('a task is Done when all its subtasks are, In Progress once any has started, else To do', () => {
  assert.equal(statusFromSubtasks(['done', 'done']), 'done');
  assert.equal(statusFromSubtasks(['done', 'todo']), 'doing');
  assert.equal(statusFromSubtasks(['todo', 'doing']), 'doing');
  assert.equal(statusFromSubtasks(['todo', 'todo']), 'todo');
});
test('every task is led by someone working on it', () => {
  for (const t of data.tasks) {
    assert.equal(typeof t.assignee, 'number', t.title);
    assert.ok(data.subtasks.some((s) => s.taskKey === t.key && s.assignee === t.assignee), t.title);
  }
});
test('each person works on 5 tasks in a row, and every task gets one or two people', () => {
  const counts = Array.from({ length: 60 }, (_, i) => peopleOnTask(i, 60, 20).length);
  for (const n of counts) assert.ok(n === 1 || n === 2);
  assert.deepEqual(peopleOnTask(0, 60, 20), [0, 12]);
  assert.deepEqual(peopleOnTask(59, 60, 20), [11]);
});
test('the same seed gives the same data, and another seed gives different statuses', () => {
  assert.deepEqual(buildStressData({ now, seed: 42 }), data);
  const other = buildStressData({ now, seed: 7 });
  assert.notDeepEqual(other.subtasks.map((s) => s.status), data.subtasks.map((s) => s.status));
});
test('the random numbers are between 0 and 1', () => {
  const random = seededRandom(3);
  for (let i = 0; i < 100; i += 1) {
    const n = random();
    assert.ok(n >= 0 && n < 1);
  }
});
test('each person gets their own email address, new on every run', () => {
  assert.equal(stressEmail('Tomás Silva', 'abc'), 'tomas.silva.abc@example.com');
  const emails = STRESS_PEOPLE.map((name) => stressEmail(name, 'run1'));
  assert.equal(new Set(emails).size, emails.length);
  for (const email of emails) assert.match(email, /^[a-z.]+\.run1@example\.com$/);
  assert.notEqual(stressEmail('Liam Chen', 'run1'), stressEmail('Liam Chen', 'run2'));
});
