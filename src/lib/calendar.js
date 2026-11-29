import { taskPath } from './paths.js';

// Every dated task and subtask, grouped by day: Map('YYYY-MM-DD' => [{ item, project, to }]).
// Takes the visible tasks (see visibleTasks in hierarchy.js). Projects have no due dates.
export function dueEntries(tasks, projects) {
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const byDay = new Map();
  let undated = 0;
  for (const task of tasks) {
    if (!task.dueDate) {
      undated += 1;
      continue;
    }
    if (!byDay.has(task.dueDate)) byDay.set(task.dueDate, []);
    byDay.get(task.dueDate).push({ item: task, project: projectById.get(task.projectId), to: taskPath(task) });
  }
  return { byDay, undated };
}
