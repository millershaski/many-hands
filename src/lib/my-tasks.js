import { bySoonestDue, isOverdue } from './dates.js';

// The tasks you're holding and haven't finished, soonest due first. Done tasks stay on the Me page.
// Skips tasks left behind by a deleted issue, since nobody can open those.
export function tasksAssignedTo(uid, tasks, issues) {
  const issueIds = new Set(issues.map((issue) => issue.id));
  return tasks
    .filter((task) => task.assigneeId === uid && task.status !== 'done' && issueIds.has(task.issueId))
    .sort(bySoonestDue);
}

// The line under the heading, e.g. "3 on your plate, 1 overdue. Soonest due first."
export function assignedSummary(tasks, now = new Date()) {
  if (!tasks.length) return 'Nothing is assigned to you right now.';
  const overdue = tasks.filter((task) => isOverdue(task, now)).length;
  return `${tasks.length} on your plate${overdue ? `, ${overdue} overdue` : ''}. Soonest due first.`;
}
