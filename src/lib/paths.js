// Where each project and task lives in the app.
export const projectPath = (projectId) => `/projects/${projectId}`;
export const taskPath = (task) => `/projects/${task.projectId}/tasks/${task.id}`;

// Where the task and project forms go when they close: back to where they were opened from. That's
// after saving too, and after creating: a new task, subtask, project or subproject doesn't open.
// The edit form goes back to its task; a new subtask's form to the task it's under; a new task's
// form to its project. A project form goes back to its project (the parent, for a new subproject),
// or to the projects list for a new top-level project.
export const taskFormReturnPath = ({ task, above, projectId }) => (task ? taskPath(task) : above ? taskPath(above) : projectPath(projectId));
export const projectFormReturnPath = (projectId) => (projectId ? projectPath(projectId) : '/projects');

// The page underneath any dialog open on top of it (a task panel, or an edit or new form), so
// opening a dialog doesn't count as changing page.
export const pageOf = (pathname) => pathname.replace(/\/(tasks\/.*|subprojects\/new|edit|new)$/, '');
