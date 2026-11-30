import { todayISO } from './dates.js';

// Whether a project is on track, from its due date and its items' due dates: its main tasks and
// subprojects (see dashboardItems in health.js). Dates are 'YYYY-MM-DD' days, so plain string
// comparison orders them.
// - Overdue: its due date has passed and some items aren't done. This wins over the others.
// - Behind schedule: some items have no due date, or are due after the project.
// - On schedule: every item is due on or before the project. A project with no due date is
//   always on schedule.
export const SCHEDULE_LABEL = { on: 'On schedule', behind: 'Behind schedule', overdue: 'Overdue' };

export function projectSchedule(project, tasks, now = new Date()) {
  const due = project.dueDate || null;
  const total = tasks.length;
  const unfinished = tasks.filter((t) => t.status !== 'done').length;
  const undated = tasks.filter((t) => !t.dueDate).length;
  const late = due ? tasks.filter((t) => t.dueDate && t.dueDate > due).length : 0;
  // Tasks due on or before the project's due date. With no project due date, every task is fine.
  const inTime = due ? tasks.filter((t) => t.dueDate && t.dueDate <= due).length : total;
  let status = 'on';
  if (due && due < todayISO(now) && unfinished > 0) status = 'overdue';
  else if (due && (undated > 0 || late > 0)) status = 'behind';
  return { status, label: SCHEDULE_LABEL[status], due, total, inTime, undated, late, unfinished };
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// The sentence beside the ring on the project dashboard. formatDate turns a 'YYYY-MM-DD' day into
// display text (formatDue in dates.js).
export function scheduleSentence(schedule, formatDate) {
  const { status, due, total, undated, late, unfinished } = schedule;
  if (status === 'overdue') return `Was due ${formatDate(due)}. ${count(unfinished, 'item is', 'items are')} unfinished.`;
  if (status === 'behind') {
    const parts = [];
    if (undated) parts.push(`${count(undated, 'item has', 'items have')} no due date`);
    if (late) parts.push(`${count(late, 'item is', 'items are')} due after the project`);
    return `${parts.join(' and ')}.`;
  }
  if (!due) return 'No due date.';
  return total ? `Every item is due by ${formatDate(due)}.` : `Due ${formatDate(due)}.`;
}
