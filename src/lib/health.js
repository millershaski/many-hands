// The project dashboard's numbers: how many tasks are finished, how many aren't, and the share
// finished as a whole percentage. Give it a project's main tasks: subtasks don't count.
export function completionStats(tasks) {
  const total = tasks.length;
  const finished = tasks.filter((t) => t.status === 'done').length;
  const percent = total ? Math.round((finished / total) * 100) : 0;
  return { unfinished: total - finished, finished, total, percent };
}
