import { filterMembers } from './filter.js';
import { canChangeStatus, canEditTask } from './hierarchy.js';

// The tabs above a project's task list. "To do" is everything not finished yet.
export const TASK_FILTERS = { all: 'All', open: 'To do', done: 'Done' };

// Takes rows from projectTaskRows() in hierarchy.js ({ item, depth }). With every task showing,
// subtasks stay indented under their task. Filtered, a subtask's task may be hidden, so the rows
// lose their indent rather than hang under the wrong task.
export function filterTaskRows(rows, filter = 'all') {
  if (filter === 'open') return rows.filter(({ item }) => item.status !== 'done').map(({ item }) => ({ item, depth: 0 }));
  if (filter === 'done') return rows.filter(({ item }) => item.status === 'done').map(({ item }) => ({ item, depth: 0 }));
  return rows;
}

// What the empty list says for each tab.
export function emptyTaskText(filter = 'all') {
  if (filter === 'open') return 'Nothing left to do.';
  if (filter === 'done') return 'Nothing finished yet.';
  return 'No tasks yet.';
}

// The checkbox marks a task done, or back to To do. It's for whoever may change its status
// (see canChangeStatus): whoever holds it, and the task's owners, even when nobody holds it.
export const canCheckOff = (task, ctx) => canChangeStatus(task, ctx);
export const statusWhenChecked = (checked) => (checked ? 'done' : 'todo');

// The status window (To do, In Progress, Done), opened from a task's status for the same people as the
// checkbox. labels is TASK_STATUS; the task's own status is marked current.
export const statusChoices = (task, labels) => Object.entries(labels).map(([status, label]) => ({ status, label, current: task.status === status }));

// The button beside a task's due date on its page, for the same people as the checkbox:
// Mark Complete, which turns into Completed. Pressing Completed puts the task back to To do.
export const taskStatusButton = (task) => (task.status === 'done'
  ? { label: 'Completed', status: statusWhenChecked(false) }
  : { label: 'Mark Complete', status: statusWhenChecked(true) });

// The assign window. Anyone can take a task nobody holds ("Assign to me"). The task's owners
// (see canEditTask) can also pick anyone from the list of people, themselves included, or make it
// unassigned again. Whoever holds it can only give it up (Unassign). The current holder isn't
// offered again.
export function assignChoices(task, ctx, members) {
  const canEdit = canEditTask(task, ctx);
  const holds = Boolean(task.assigneeId) && task.assigneeId === ctx.uid;
  const me = !task.assigneeId || (canEdit && !holds);
  const people = canEdit ? members.filter((m) => m.id !== task.assigneeId) : [];
  return { me, people, unassign: Boolean(task.assigneeId) && (canEdit || holds) };
}

// The assign window's search: it narrows down the list of people, by name or email (see
// filterMembers). "Assign to me" and Unassign stay either way.
export const searchAssignChoices = (choices, search) => ({ ...choices, people: filterMembers(choices.people, search) });

// The assign window's rows, in order: Unassign first, then "Assign to me", then the list of people.
export function assignRows({ me, people, unassign }) {
  return [
    ...(unassign ? [{ kind: 'unassign' }] : []),
    ...(me ? [{ kind: 'me' }] : []),
    ...people.map((person) => ({ kind: 'person', person })),
  ];
}

// Whether the assign window has anything to offer, so the holder's name can open it.
export const canOpenAssign = (choices) => choices.me || choices.people.length > 0 || choices.unassign;
