import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEARCH_LIMIT,
  applySearch,
  describeQuery,
  emptyQuery,
  isEmptyQuery,
  keywordQuery,
  parseSearchReply,
  searchMessages,
} from '../src/lib/ai-search.js';

const today = '2026-12-01';
const members = [{ id: 'maya', name: 'Maya Okafor' }, { id: 'liam', name: 'Liam Chen' }, { id: 'me', name: 'Tyler' }];
const projects = [
  { id: 'game', name: 'Stress Test Project', parentId: null, status: 'active', dueDate: '2027-04-28', description: '' },
  { id: 'audio', name: 'Audio & Music', parentId: 'game', status: 'active', dueDate: '2027-03-10', description: 'The soundtrack' },
  { id: 'sfx', name: 'Sound effects', parentId: 'audio', status: 'completed', dueDate: null, description: '' },
  { id: 'art', name: 'Art & Animation', parentId: 'game', status: 'active', dueDate: '2026-11-20', description: '' },
];
const task = (id, extra) => ({ id, parentId: null, projectId: 'audio', title: id, description: '', status: 'todo', assigneeId: null, dueDate: null, ...extra });
const tasks = [
  task('Overworld theme', { assigneeId: 'maya', dueDate: '2026-11-25', status: 'doing' }),
  task('Boss battle music', { assigneeId: 'maya', dueDate: '2026-12-20' }),
  task('Sword sounds', { projectId: 'sfx', assigneeId: 'liam', dueDate: '2026-11-28', status: 'done' }),
  task('Mix the boss music', { parentId: 'Boss battle music', assigneeId: 'me', dueDate: '2026-12-10' }),
  task('Hero model', { projectId: 'art', description: 'Rig and texture the hero' }),
];
const ctx = { members, projects, uid: 'me' };
const run = (query) => applySearch(query, { projects, tasks, today }).results.map((r) => r.item.id);
const reply = (data) => parseSearchReply(JSON.stringify(data), ctx);

// ---- asking the model ----
test('the model gets the request, today, and the names of people and projects, but no tasks', () => {
  const [system, user] = searchMessages({ question: "Maya's overdue audio tasks", members, projects, today });
  assert.equal(system.role, 'system');
  assert.equal(user.role, 'user');
  assert.equal(user.content, "Maya's overdue audio tasks");
  assert.match(system.content, /Today is 2026-12-01/);
  assert.match(system.content, /People: Maya Okafor; Liam Chen; Tyler/);
  assert.match(system.content, /Projects: Stress Test Project; Audio & Music; Sound effects; Art & Animation/);
  assert.doesNotMatch(system.content, /Overworld theme/);
});
test('a very long request is cut short', () => {
  assert.equal(searchMessages({ question: 'x'.repeat(900), members, projects, today })[1].content.length, 500);
});

// ---- reading the reply ----
test('a reply of plain JSON becomes the filters', () => {
  const q = reply({ kinds: ['task'], statuses: ['doing'], keywords: ['music', 'theme'], overdue: true, dueBefore: '2026-12-31', dueAfter: '2026-11-01', noDueDate: false });
  assert.deepEqual(q, { ...emptyQuery(), kinds: ['task'], statuses: ['doing'], keywords: ['music', 'theme'], overdue: true, dueBefore: '2026-12-31', dueAfter: '2026-11-01' });
});
test('JSON wrapped in other text or a code block still works', () => {
  assert.deepEqual(parseSearchReply('Here you go:\n```json\n{"kinds":["project"]}\n```', ctx).kinds, ['project']);
});
test('a reply that is not usable gives nothing', () => {
  for (const text of ['', 'no idea', '{not json}', '[1, 2]', null]) assert.equal(parseSearchReply(text, ctx), null, String(text));
});
test('names become people: "me" is the searcher, "nobody" is unassigned, matching ignores case', () => {
  assert.deepEqual(reply({ assignees: ['maya okafor', 'me', 'nobody'] }).assignees, ['maya', 'me', null]);
});
test('a person who does not exist matches nothing, rather than everyone', () => {
  const q = reply({ assignees: ['Nobody Real'] });
  assert.deepEqual(q.assignees, []);
  assert.deepEqual(run(q), []);
});
test('a project includes its subprojects, at any depth', () => {
  assert.deepEqual(reply({ projects: ['Audio & Music'] }).projectIds, ['audio', 'sfx']);
  assert.deepEqual(reply({ projects: ['Stress Test Project'] }).projectIds.sort(), ['art', 'audio', 'game', 'sfx']);
});
test('a project that does not exist matches nothing', () => {
  assert.deepEqual(reply({ projects: ['Moon base'] }).projectIds, []);
});
test('unknown kinds and statuses, bad dates and odd values are dropped', () => {
  const q = reply({ kinds: ['task', 'epic'], statuses: ['doing', 'blocked'], dueBefore: 'next week', overdue: 'yes', keywords: 'music' });
  assert.deepEqual(q.kinds, ['task']);
  assert.deepEqual(q.statuses, ['doing']);
  assert.equal(q.dueBefore, null);
  assert.equal(q.overdue, false);
  assert.deepEqual(q.keywords, ['music']);
});

// ---- applying the filters ----
test('kinds: projects, tasks or subtasks', () => {
  assert.deepEqual(run({ ...emptyQuery(), kinds: ['subtask'] }), ['Mix the boss music']);
  assert.deepEqual(run({ ...emptyQuery(), kinds: ['project'], statuses: ['completed'] }), ['sfx']);
});
test('people: who a task is assigned to, or nobody; projects have no one assigned', () => {
  assert.deepEqual(run({ ...emptyQuery(), assignees: ['maya'] }), ['Overworld theme', 'Boss battle music']);
  assert.deepEqual(run({ ...emptyQuery(), assignees: [null] }), ['Hero model']);
});
test('projects: what is in them and their subprojects, and the projects themselves', () => {
  assert.deepEqual(run({ ...emptyQuery(), projectIds: ['art'] }), ['art', 'Hero model']);
});
test('overdue: past due and not finished, tasks and projects alike', () => {
  assert.deepEqual(run({ ...emptyQuery(), overdue: true }), ['art', 'Overworld theme']);
});
test('due dates: between two days, inclusive, and nothing undated', () => {
  assert.deepEqual(run({ ...emptyQuery(), dueAfter: '2026-11-28', dueBefore: '2026-12-10' }), ['Sword sounds', 'Mix the boss music']);
});
test('no due date', () => {
  assert.deepEqual(run({ ...emptyQuery(), noDueDate: true }), ['sfx', 'Hero model']);
});
test('keywords from the model: any of them, in names and descriptions, ignoring case', () => {
  assert.deepEqual(run({ ...emptyQuery(), keywords: ['MUSIC', 'texture'] }), ['audio', 'Mix the boss music', 'Boss battle music', 'Hero model']);
});
test('every filter has to match', () => {
  assert.deepEqual(run({ ...emptyQuery(), keywords: ['music'], assignees: ['me'] }), ['Mix the boss music']);
});
test('results are projects first, then tasks soonest due first', () => {
  const kinds = applySearch({ ...emptyQuery(), keywords: ['o'] }, { projects, tasks, today }).results.map((r) => r.kind);
  assert.equal(kinds.indexOf('task') > kinds.lastIndexOf('project'), true);
  assert.deepEqual(run({ ...emptyQuery(), kinds: ['task', 'subtask'], assignees: ['maya', 'me'] }), ['Overworld theme', 'Mix the boss music', 'Boss battle music']);
});
test('a search with no filters finds nothing', () => {
  assert.equal(isEmptyQuery(emptyQuery()), true);
  assert.deepEqual(applySearch(emptyQuery(), { projects, tasks, today }), { results: [], total: 0 });
});
test(`at most ${SEARCH_LIMIT} results are shown, with the full count`, () => {
  const many = Array.from({ length: SEARCH_LIMIT + 5 }, (_, i) => task(`t${i}`, { title: 'paint' }));
  const found = applySearch({ ...emptyQuery(), keywords: ['paint'] }, { projects: [], tasks: many, today });
  assert.equal(found.results.length, SEARCH_LIMIT);
  assert.equal(found.total, SEARCH_LIMIT + 5);
});

// ---- the plain search ----
test('without the AI, every word has to be found', () => {
  assert.deepEqual(run(keywordQuery('boss MUSIC')), ['Mix the boss music', 'Boss battle music']);
  assert.deepEqual(run(keywordQuery('boss theme')), []);
  assert.equal(isEmptyQuery(keywordQuery('   ')), true);
});

// ---- showing what was searched for ----
const describe = (q) => describeQuery(q, {
  nameOf: (id) => members.find((m) => m.id === id)?.name,
  projectById: new Map(projects.map((p) => [p.id, p])),
  uid: 'me',
  formatDate: (d) => `[${d}]`,
});
test('the filters are shown as short labels', () => {
  const q = reply({ kinds: ['task', 'subtask'], statuses: ['todo', 'doing'], assignees: ['Maya Okafor', 'me', 'nobody'], projects: ['Audio & Music'], overdue: true, keywords: ['music', 'sound'] });
  assert.deepEqual(describe(q), [
    'Tasks, Subtasks',
    'To do, In Progress',
    'Assigned to Maya Okafor, you, nobody',
    'In Audio & Music',
    'Overdue',
    'Mentions “music” or “sound”',
  ]);
});
test('due date labels', () => {
  assert.deepEqual(describe({ ...emptyQuery(), dueAfter: '2026-12-01', dueBefore: '2026-12-31' }), ['Due [2026-12-01] to [2026-12-31]']);
  assert.deepEqual(describe({ ...emptyQuery(), dueBefore: '2026-12-31' }), ['Due by [2026-12-31]']);
  assert.deepEqual(describe({ ...emptyQuery(), dueAfter: '2026-12-01', noDueDate: false }), ['Due from [2026-12-01]']);
  assert.deepEqual(describe({ ...emptyQuery(), noDueDate: true }), ['No due date']);
});
test('people and projects that do not exist say so', () => {
  assert.deepEqual(describe(reply({ assignees: ['Ghost'], projects: ['Moon base'] })), ['Assigned to someone unknown', 'In an unknown project']);
});
test('the plain search shows its words', () => {
  assert.deepEqual(describe(keywordQuery('boss music')), ['With “boss” and “music”']);
});
