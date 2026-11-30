// What a project's dashboard counts: its items, which are its main tasks and its subprojects
// (subtasks and the subprojects' own contents don't count). Each is { status, dueDate }, with a
// completed subproject counting as done and an open one as not done yet.
export function dashboardItems(tasks, subprojects) {
  return [
    ...tasks.map((t) => ({ status: t.status, dueDate: t.dueDate || null })),
    ...subprojects.map((p) => ({ status: p.status === 'completed' ? 'done' : 'todo', dueDate: p.dueDate || null })),
  ];
}

// The project dashboard's numbers: how many items are finished, how many aren't, and the share
// finished as a whole percentage. Give it dashboardItems().
export function completionStats(tasks) {
  const total = tasks.length;
  const finished = tasks.filter((t) => t.status === 'done').length;
  const percent = total ? Math.round((finished / total) * 100) : 0;
  return { unfinished: total - finished, finished, total, percent };
}
