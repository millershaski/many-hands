import { canEditTask } from './hierarchy.js';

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

// The checkbox marks a task done, or back to To do. It's for whoever may change the task
// (see canEditTask), and only once someone holds it: a task nobody holds can't be underway.
export const canCheckOff = (task, ctx) => Boolean(task.assigneeId) && canEditTask(task, ctx);
export const statusWhenChecked = (checked) => (checked ? 'done' : 'todo');
