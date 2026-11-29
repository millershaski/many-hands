import { bySoonestDue, isOverdue } from './dates.js';

// The tasks and subtasks you're holding and haven't finished, soonest due first. Done tasks stay on
// the Me page. Takes the visible tasks (see visibleTasks in hierarchy.js), so anything under a
// deleted project or task is already gone.
export function tasksAssignedTo(uid, tasks) {
  return tasks
    .filter((task) => task.assigneeId === uid && task.status !== 'done')
    .sort(bySoonestDue);
}

// The line under the heading, e.g. "3 on your plate, 1 overdue. Soonest due first."
export function assignedSummary(tasks, now = new Date()) {
  if (!tasks.length) return 'Nothing is assigned to you right now.';
  const overdue = tasks.filter((task) => isOverdue(task, now)).length;
  return `${tasks.length} on your plate${overdue ? `, ${overdue} overdue` : ''}. Soonest due first.`;
}
