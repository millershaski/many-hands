// AI search (pages/Search.jsx). The model turns a request in plain words ("Maya's overdue audio
// tasks") into search filters, and the app applies them to everything it has. The model only sees
// the names of people and projects, never the tasks, so it works however much there is.
// Without the AI, a plain search for the words is used instead (keywordQuery).
import { bySoonestDue, formatDue } from './dates.js';
import { descendantIds } from './hierarchy.js';

export const SEARCH_LIMIT = 100;
const KINDS = ['project', 'task', 'subtask'];
const STATUSES = ['todo', 'doing', 'done', 'active', 'completed'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MAX_KEYWORDS = 12;

// ---- asking the model ----

export function searchMessages({ question, members, projects, today }) {
  const system = [
    'You turn a search request for a volunteer task app into search filters.',
    'Reply with only one JSON object and no other text. Never call tools.',
    'Every field is optional. Leave out anything the request does not ask for.',
    '- keywords: words or short phrases to look for in names and descriptions. Add close synonyms (for "sound", also "audio" and "music"). Leave out words another field already covers, and filler words.',
    '- kinds: any of "project", "task", "subtask".',
    '- statuses: tasks are "todo" (To do), "doing" (In Progress) or "done" (Done); projects are "active" or "completed". For unfinished things use ["todo", "doing", "active"].',
    '- assignees: exact names from the People list. Use "me" for the person searching and "nobody" for tasks nobody is assigned to.',
    '- projects: exact names from the Projects list. Their subprojects are included.',
    `- dueBefore, dueAfter: YYYY-MM-DD days, both inclusive. Today is ${today}.`,
    '- overdue: true for things past their due date that are not finished.',
    '- noDueDate: true for things with no due date.',
    'Example: "Maya\'s overdue audio tasks" -> {"kinds":["task","subtask"],"assignees":["Maya Okafor"],"projects":["Audio & Music"],"overdue":true}',
    `People: ${members.map((m) => m.name).join('; ') || 'none'}`,
    `Projects: ${projects.map((p) => p.name).join('; ') || 'none'}`,
  ].join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: String(question).slice(0, 500) },
  ];
}

// ---- reading the reply ----

const lower = (s) => String(s).trim().toLowerCase();
const strings = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]).filter((s) => typeof s === 'string' && s.trim());

// The filters from the model's reply, checked against what exists, or null if it isn't usable.
// People and projects it names that don't exist match nothing, rather than widening the search.
export function parseSearchReply(text, { members, projects, uid }) {
  const raw = String(text || '');
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  let data;
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;

  const query = emptyQuery();
  query.keywords = strings(data.keywords).map((k) => k.trim().slice(0, 60)).slice(0, MAX_KEYWORDS);
  query.kinds = strings(data.kinds).map(lower).filter((k) => KINDS.includes(k));
  query.statuses = strings(data.statuses).map(lower).filter((s) => STATUSES.includes(s));

  const assignees = strings(data.assignees);
  if (assignees.length) {
    query.assignees = assignees.flatMap((name) => {
      const n = lower(name);
      if (n === 'me') return [uid];
      if (n === 'nobody') return [null];
      const found = members.filter((m) => lower(m.name) === n);
      return found.map((m) => m.id);
    });
  }
  const projectNames = strings(data.projects);
  if (projectNames.length) {
    const named = projects.filter((p) => projectNames.some((name) => lower(name) === lower(p.name)));
    query.projectIds = [...new Set(named.flatMap((p) => [p.id, ...descendantIds(projects, p.id)]))];
  }
  if (ISO.test(data.dueBefore)) query.dueBefore = data.dueBefore;
  if (ISO.test(data.dueAfter)) query.dueAfter = data.dueAfter;
  query.overdue = data.overdue === true;
  query.noDueDate = data.noDueDate === true;
  return query;
}

// No filters at all. keywords match if any of them is found (the model adds synonyms);
// allWords is for plain searches, where every word has to be found.
export function emptyQuery() {
  return { keywords: [], allWords: false, kinds: [], statuses: [], assignees: null, projectIds: null, dueBefore: null, dueAfter: null, overdue: false, noDueDate: false };
}

// The plain search, without the AI: everything that has all the words.
export function keywordQuery(text) {
  return { ...emptyQuery(), keywords: String(text).toLowerCase().split(/\s+/).filter(Boolean).slice(0, MAX_KEYWORDS), allWords: true };
}

// ---- applying the filters ----

const finished = (item, kind) => (kind === 'project' ? item.status === 'completed' : item.status === 'done');

function matches(item, kind, query, today) {
  if (query.kinds.length && !query.kinds.includes(kind)) return false;
  if (query.statuses.length && !query.statuses.includes(item.status)) return false;
  if (query.assignees) {
    if (kind === 'project' || !query.assignees.includes(item.assigneeId ?? null)) return false;
  }
  if (query.projectIds && !query.projectIds.includes(kind === 'project' ? item.id : item.projectId)) return false;
  const due = item.dueDate || null;
  if (query.noDueDate && due) return false;
  if ((query.dueBefore || query.dueAfter || query.overdue) && !due) return false;
  if (query.dueBefore && due > query.dueBefore) return false;
  if (query.dueAfter && due < query.dueAfter) return false;
  if (query.overdue && (due >= today || finished(item, kind))) return false;
  if (query.keywords.length) {
    const text = `${kind === 'project' ? item.name : item.title} ${item.description || ''}`.toLowerCase();
    const found = (k) => text.includes(k.toLowerCase());
    if (query.allWords ? !query.keywords.every(found) : !query.keywords.some(found)) return false;
  }
  return true;
}

// What matches: projects first, then tasks and subtasks, soonest due first. At most SEARCH_LIMIT;
// total says how many matched in all. A search with no filters at all finds nothing.
export function applySearch(query, { projects, tasks, today }) {
  if (isEmptyQuery(query)) return { results: [], total: 0 };
  const found = [
    ...projects.filter((p) => matches(p, 'project', query, today)).map((item) => ({ kind: 'project', item })),
    ...tasks
      .map((t) => ({ kind: t.parentId ? 'subtask' : 'task', item: t }))
      .filter(({ item, kind }) => matches(item, kind, query, today))
      .sort((a, b) => bySoonestDue(a.item, b.item)),
  ];
  return { results: found.slice(0, SEARCH_LIMIT), total: found.length };
}

export function isEmptyQuery(q) {
  return !q.keywords.length && !q.kinds.length && !q.statuses.length && !q.assignees && !q.projectIds
    && !q.dueBefore && !q.dueAfter && !q.overdue && !q.noDueDate;
}

// ---- showing what was searched for ----

const KIND_LABEL = { project: 'Projects', task: 'Tasks', subtask: 'Subtasks' };
const STATUS_LABEL = { todo: 'To do', doing: 'In Progress', done: 'Done', active: 'Active', completed: 'Completed' };

// Short labels for the filters, shown above the results, so it's clear how the request was read.
export function describeQuery(query, { nameOf, projectById, uid, formatDate = formatDue }) {
  const labels = [];
  if (query.kinds.length) labels.push(query.kinds.map((k) => KIND_LABEL[k]).join(', '));
  if (query.statuses.length) labels.push(query.statuses.map((s) => STATUS_LABEL[s]).join(', '));
  if (query.assignees) {
    const who = query.assignees.map((id) => (id === null ? 'nobody' : id === uid ? 'you' : nameOf(id)));
    labels.push(who.length ? `Assigned to ${who.join(', ')}` : 'Assigned to someone unknown');
  }
  if (query.projectIds) {
    // Only the projects named, not the subprojects included with them.
    const named = query.projectIds.map((id) => projectById.get(id)).filter((p) => p && !query.projectIds.includes(p.parentId));
    labels.push(named.length ? `In ${named.map((p) => p.name).join(', ')}` : 'In an unknown project');
  }
  if (query.overdue) labels.push('Overdue');
  if (query.dueAfter && query.dueBefore) labels.push(`Due ${formatDate(query.dueAfter)} to ${formatDate(query.dueBefore)}`);
  else if (query.dueBefore) labels.push(`Due by ${formatDate(query.dueBefore)}`);
  else if (query.dueAfter) labels.push(`Due from ${formatDate(query.dueAfter)}`);
  if (query.noDueDate) labels.push('No due date');
  if (query.keywords.length) {
    const words = query.keywords.map((k) => `“${k}”`);
    labels.push(query.allWords ? `With ${words.join(' and ')}` : `Mentions ${words.join(' or ')}`);
  }
  return labels;
}
